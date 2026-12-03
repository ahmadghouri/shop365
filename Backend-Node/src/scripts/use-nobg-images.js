/**
 * Point imported products at their background-removed images.
 *
 *   node src/scripts/use-nobg-images.js            → switch prod/X.jpg → prod-nobg/X.png
 *   node src/scripts/use-nobg-images.js --revert   → switch back to the originals
 *
 * Only products whose cut-out exists in uploads/prod-nobg are switched, so it
 * is safe to run while the background removal is still in progress, and again
 * afterwards. Originals in uploads/prod are never deleted.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const { MONGODB_URI } = require('../config/env');
const Product = require('../modules/products/product.model');

const REVERT = process.argv.includes('--revert');
const UPLOADS = path.join(__dirname, '..', '..', 'uploads');

async function main() {
  if (!/localhost|127\.0\.0\.1/.test(MONGODB_URI)) {
    throw new Error('MONGODB_URI is not a local database — refusing to write.');
  }
  await connectDatabase();

  const pattern = REVERT ? /^prod-nobg\// : /^prod\//;
  const products = await Product.find({ image: pattern }).select('image').lean();

  // Original file names by stem, for --revert (prod/abc.jpeg ← prod-nobg/abc.png).
  const originals = new Map();
  if (REVERT) {
    for (const f of fs.readdirSync(path.join(UPLOADS, 'prod'))) {
      originals.set(path.parse(f).name, `prod/${f}`);
    }
  }

  const ops = [];
  for (const p of products) {
    const stem = path.parse(p.image).name;
    let next = null;
    if (REVERT) next = originals.get(stem) || null;
    else if (fs.existsSync(path.join(UPLOADS, 'prod-nobg', `${stem}.png`))) next = `prod-nobg/${stem}.png`;
    if (next && next !== p.image) {
      ops.push({ updateOne: { filter: { _id: p._id }, update: { $set: { image: next } } } });
    }
  }

  if (ops.length) await Product.bulkWrite(ops, { ordered: false });
  console.log(`${REVERT ? 'Reverted' : 'Switched'} ${ops.length} of ${products.length} products.`);
}

main()
  .catch((e) => {
    console.error(e.message || e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
