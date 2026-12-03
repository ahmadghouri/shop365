/**
 * Copy the live Shop365 catalog (theshop365.com) into the LOCAL database.
 *
 *   npm run import:prod              → dry run: browse + count, nothing written
 *   npm run import:prod -- --apply   → download images + write to local DB
 *   add --show to watch the browser, --source=https://… for another site
 *
 * How: Playwright opens the live site in Edge/Chrome like a visitor, then reads
 * the same public API the site itself uses (shops, sub-shops and every
 * shop's products). Only GET requests — the live site is never
 * changed. Customers, orders, reviews and riders are NOT copied.
 *
 * Writes (only with --apply), into the DB in MONGODB_URI (your local one):
 *   - images  → uploads/prod/<file>  (served at /uploads/prod/<file>)
 *   - shops + their products, and one category per shop type (the app lists
 *     shops by category, so they need one to show up)
 * Each live record gets a fixed ObjectId derived from its live id, so running
 * it again updates the same records instead of duplicating them. Nothing
 * already in the local DB is deleted.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const { connectDatabase } = require('../config/database');
const { MONGODB_URI } = require('../config/env');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const SHOW = args.includes('--show');
const SOURCE = (args.find((a) => a.startsWith('--source='))?.split('=')[1] || 'https://theshop365.com').replace(/\/$/, '');
const API = `${SOURCE}/api`;
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'prod');

// Fixed ObjectIds: <kind hex><live id in hex>, 24 hex chars.
const oid = (kind, id) => new mongoose.Types.ObjectId(kind + Number(id).toString(16).padStart(24 - kind.length, '0'));
const KIND = { business: 'b365', product: 'a365' };

const log = (...m) => console.log(...m);
const unwrap = (j) => (j && typeof j === 'object' && 'data' in j ? j.data : j);
const date = (v) => (v ? new Date(v) : undefined);

/** Run `fn` over items with at most `n` at a time. */
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
}

async function launchBrowser() {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: !SHOW });
    } catch {
      /* try the next installed browser */
    }
  }
  throw new Error('Neither Microsoft Edge nor Google Chrome could be started.');
}

async function main() {
  log(`\nSource: ${SOURCE}`);
  log(`Target: ${MONGODB_URI.replace(/\/\/[^@]*@/, '//***@')}`);
  log(APPLY ? '=== APPLY: images will be downloaded and the local DB updated ===\n' : '=== DRY RUN (nothing is written; add --apply) ===\n');
  if (APPLY && !/localhost|127\.0\.0\.1/.test(MONGODB_URI)) {
    throw new Error('MONGODB_URI is not a local database — refusing to write. Point it at your local MongoDB first.');
  }

  const browser = await launchBrowser();
  const context = await browser.newContext();
  const page = await context.newPage();
  log('Opening the live site…');
  await page.goto(SOURCE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const http = context.request;

  const get = async (p, tries = 3) => {
    for (let t = 1; ; t++) {
      try {
        const res = await http.get(`${API}${p}`, { timeout: 60000 });
        if (!res.ok()) throw new Error(`HTTP ${res.status()}`);
        return unwrap(await res.json());
      } catch (e) {
        if (t >= tries) throw new Error(`GET ${p} failed: ${e.message}`);
        await page.waitForTimeout(1000 * t);
      }
    }
  };

  // ---- 1. Shops (top-level + every sub-shop) ----
  log('Reading shops…');
  const listed = await get('/business');
  const shops = new Map(listed.map((b) => [b.id, b]));
  const parents = listed.filter((b) => !b.parent_id);
  await pool(parents, 4, async (b) => {
    const subs = await get(`/business/${b.id}/sub-businesses`).catch(() => []);
    for (const s of Array.isArray(subs) ? subs : []) shops.set(s.id, s);
  });
  log(`  ${shops.size} shops (${parents.length} top-level)`);

  // ---- 2. Every shop's products ----
  log('Reading products of every shop…');
  const products = new Map();
  let done = 0;
  const failedShops = [];
  await pool([...shops.values()], 4, async (b) => {
    try {
      let list;
      try {
        list = await get(`/business/${b.id}/products`);
      } catch {
        // Some shops error on that endpoint — use the paged list the shop page uses.
        list = [];
        for (let pageNo = 1; pageNo <= 200; pageNo++) {
          const res = await get(`/all-products/${b.id}?page=${pageNo}`);
          const pg = res?.products;
          list.push(...(pg?.data || []));
          if (!pg?.data?.length || pageNo >= (pg.last_page || 1)) break;
        }
      }
      for (const p of Array.isArray(list) ? list : []) {
        if (p.type === 'easy_buy' || p.deleted_at) continue;
        products.set(p.id, p);
      }
    } catch (e) {
      failedShops.push(`${b.name} (#${b.id}): ${e.message}`);
    }
    if (++done % 20 === 0 || done === shops.size) log(`  ${done}/${shops.size} shops · ${products.size} products`);
  });

  // ---- 3. Images to download ----
  const imageJobs = new Map(); // absolute url → local file name
  const localImage = (url) => {
    if (!url || !/^https?:\/\//.test(url) || /\/be\/?$/.test(url)) return null;
    const name = path.basename(new URL(url).pathname);
    if (!name || !/\.\w{2,5}$/.test(name)) return null;
    imageJobs.set(url, name);
    return `prod/${name}`;
  };

  // ---- 5. Build the local documents ----
  // Shop types are typed by hand on the live site ("Shop 365", "shop 365",
  // "shop365"): merge spellings, keep the most used one as the category name.
  const typeKey = (t) => String(t || '').toLowerCase().replace(/\s+/g, '');
  const spellings = {};
  for (const b of shops.values()) {
    const t = String(b.type || '').trim();
    if (!t) continue;
    (spellings[typeKey(t)] ||= {})[t] = (spellings[typeKey(t)][t] || 0) + 1;
  }
  const canonicalType = (t) => {
    const s = spellings[typeKey(t)];
    return s ? Object.entries(s).sort((x, y) => y[1] - x[1])[0][0] : 'Shop';
  };
  const types = [...new Set(Object.keys(spellings).map((k) => canonicalType(Object.keys(spellings[k])[0])))].sort();
  const businessDocs = [...shops.values()].map((b) => ({
    _id: oid(KIND.business, b.id),
    name: String(b.name || '').trim() || `Shop ${b.id}`,
    type: canonicalType(b.type),
    image: localImage(b.image_url) || undefined,
    opening_time: b.opening_time || undefined,
    closing_time: b.closing_time || undefined,
    discount: Number(b.discount) || 0,
    status: b.status === 'inactive' ? 'inactive' : 'active',
    parent_id: b.parent_id ? oid(KIND.business, b.parent_id) : null,
    createdAt: date(b.created_at),
    updatedAt: date(b.updated_at),
  }));
  const productDocs = [...products.values()]
    .filter((p) => shops.has(p.business_id))
    .map((p) => ({
      _id: oid(KIND.product, p.id),
      title: String(p.title || '').trim() || `Product ${p.id}`,
      description: String(p.description || '').trim() || String(p.title || '').trim(),
      type: String(p.type || '').trim() || 'Other',
      price: Number(p.price) || 0,
      image: localImage(p.image_url) || undefined,
      business_id: oid(KIND.business, p.business_id),
      discount: Number(p.discount) || 0,
      discount_type: p.discount_type === 'flat' ? 'flat' : 'percentage',
      status: p.status === undefined ? true : !!Number(p.status),
      is_active: p.is_active === undefined ? true : !!Number(p.is_active),
      createdAt: date(p.created_at),
      updatedAt: date(p.updated_at),
    }));

  log('\nFound on the live site:');
  log(`  Categories (shop types): ${types.length}  → ${types.join(', ')}`);
  log(`  Shops:                   ${businessDocs.length}`);
  log(`  Products:                ${productDocs.length}`);
  log(`  Images to download:      ${imageJobs.size}`);
  if (failedShops.length) log(`  ⚠ Shops whose products could not be read (${failedShops.length}):\n    ${failedShops.join('\n    ')}`);

  if (!APPLY) {
    await browser.close();
    log('\nDry run only. Re-run with --apply to download the images and write to the local DB.');
    return;
  }

  // ---- 6. Download images (skips files already downloaded) ----
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  let got = 0, skipped = 0;
  const missing = new Set();
  const jobs = [...imageJobs.entries()];
  await pool(jobs, 6, async ([url, name], k) => {
    const file = path.join(UPLOAD_DIR, name);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) skipped++;
    else {
      try {
        const res = await http.get(url, { timeout: 60000 });
        if (!res.ok()) throw new Error(`HTTP ${res.status()}`);
        fs.writeFileSync(file, await res.body());
        got++;
      } catch {
        missing.add(`prod/${name}`);
      }
    }
    if ((k + 1) % 250 === 0 || k + 1 === jobs.length) log(`  images ${k + 1}/${jobs.length} (new ${got}, already had ${skipped}, failed ${missing.size})`);
  });
  await browser.close();

  // Image that failed to download → keep no image (the app shows its placeholder).
  for (const d of [...businessDocs, ...productDocs]) if (d.image && missing.has(d.image)) d.image = undefined;

  // ---- 7. Write to the local DB ----
  await connectDatabase();
  const db = mongoose.connection.db;
  const upsertAll = async (name, docs) => {
    let n = 0;
    for (let i = 0; i < docs.length; i += 500) {
      const ops = docs.slice(i, i + 500).map(({ _id, createdAt, ...rest }) => {
        const set = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
        const unset = Object.fromEntries(Object.entries(rest).filter(([, v]) => v === undefined).map(([k]) => [k, '']));
        return {
          updateOne: {
            filter: { _id },
            update: { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}), $setOnInsert: { createdAt: createdAt || new Date() } },
            upsert: true,
          },
        };
      });
      const r = await db.collection(name).bulkWrite(ops, { ordered: false });
      n += r.upsertedCount + r.modifiedCount;
    }
    log(`  ${name}: ${docs.length} (${n} added/changed)`);
  };

  log('\nWriting to the local DB…');
  // Categories: one per shop type, matched by name (keeps any existing ones).
  const catId = {};
  for (const [i, name] of types.entries()) {
    const c = await db.collection('categories').findOneAndUpdate(
      { name },
      { $setOnInsert: { name, subtitle: '', status: 'active', sort_order: i, createdAt: new Date() }, $set: { updatedAt: new Date() } },
      { upsert: true, returnDocument: 'after' },
    );
    catId[name] = (c.value || c)._id;
  }
  log(`  categories: ${types.length}`);
  for (const b of businessDocs) b.category_id = catId[b.type];

  await upsertAll('businesses', businessDocs);
  await upsertAll('products', productDocs);

  log(`\nDone. Images are in ${UPLOAD_DIR}`);
}

main()
  .catch((err) => {
    console.error('\nImport failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
