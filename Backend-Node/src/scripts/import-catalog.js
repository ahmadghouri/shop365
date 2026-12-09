/**
 * Load an exported Shop365 catalog (from export-catalog.js) into THIS server's
 * database.
 *
 * Copy this file and catalog.json into the server's Backend-Node folder, then:
 *
 *   node import-catalog.js catalog.json            → dry run: shows what would change
 *   node import-catalog.js catalog.json --apply    → writes
 *
 * It uses MONGODB_URI from Backend-Node/.env. Safe to run more than once:
 *   - shops and products are added or updated by id; nothing is deleted
 *   - categories are matched by NAME to the server's existing ones (a missing
 *     one is created), and shops are linked to the server's category ids
 */
const fs = require('fs');
const path = require('path');

// Resolve packages and .env from the Backend-Node folder this is run in.
const backendRequire = require('module').createRequire(path.join(process.cwd(), 'package.json'));
backendRequire('dotenv').config({ path: path.join(process.cwd(), '.env'), quiet: true });
const mongoose = backendRequire('mongoose');
const { EJSON } = mongoose.mongo.BSON;

const file = process.argv[2];
const APPLY = process.argv.includes('--apply');
if (!file) {
  console.error('usage: node import-catalog.js catalog.json [--apply]');
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not set — run this from the Backend-Node folder (it reads .env).');
  process.exit(1);
}

/** Upsert docs by _id; returns { added, updated }. */
async function upsertById(coll, docs) {
  const ids = docs.map((d) => d._id);
  const existing = new Set((await coll.find({ _id: { $in: ids } }).project({ _id: 1 }).toArray()).map((d) => String(d._id)));
  const added = docs.filter((d) => !existing.has(String(d._id))).length;
  if (APPLY) {
    for (let i = 0; i < docs.length; i += 500) {
      const ops = docs.slice(i, i + 500).map(({ _id, createdAt, ...rest }) => ({
        updateOne: {
          filter: { _id },
          update: { $set: { ...rest, updatedAt: new Date() }, $setOnInsert: { createdAt: createdAt || new Date() } },
          upsert: true,
        },
      }));
      await coll.bulkWrite(ops, { ordered: false });
    }
  }
  return { added, updated: docs.length - added };
}

async function main() {
  const data = EJSON.parse(fs.readFileSync(file, 'utf8'), { relaxed: false });
  console.log(`Target DB: ${uri.replace(/\/\/[^@]*@/, '//***@')}`);
  console.log(APPLY ? '=== APPLY: writing ===' : '=== DRY RUN (nothing is written; add --apply) ===');
  console.log(`File: ${data.categories.length} categories, ${data.businesses.length} shops, ${data.products.length} products\n`);

  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  // Categories by name → this server's ids.
  const catMap = new Map();
  let newCats = 0;
  for (const c of data.categories) {
    let found = await db.collection('categories').findOne({ name: c.name });
    if (!found) {
      newCats++;
      if (APPLY) {
        const doc = {
          name: c.name,
          subtitle: c.subtitle || '',
          status: c.status || 'active',
          sort_order: c.sort_order ?? 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const r = await db.collection('categories').insertOne(doc);
        found = { _id: r.insertedId };
      }
    }
    if (found) catMap.set(String(c._id), found._id);
  }
  console.log(`categories: ${data.categories.length - newCats} already on server, ${newCats} new`);

  const businesses = data.businesses.map((b) => {
    const cat = catMap.get(String(b.category_id));
    return { ...b, category_id: cat || b.category_id };
  });

  const shops = await upsertById(db.collection('businesses'), businesses);
  console.log(`shops:      ${shops.added} new, ${shops.updated} updated`);
  const prods = await upsertById(db.collection('products'), data.products);
  console.log(`products:   ${prods.added} new, ${prods.updated} updated`);

  console.log(APPLY ? '\nDone.' : '\nDry run only. Run again with --apply to write.');
}

main()
  .catch((e) => {
    console.error('Import failed:', e.message || e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
