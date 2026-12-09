/**
 * Export the imported Shop365 catalog (shops + products + their categories)
 * from the LOCAL database into a bundle for the server.
 *
 *   node src/scripts/export-catalog.js <out-dir>
 *
 * Writes <out-dir>/catalog.json (Extended JSON) and <out-dir>/images.txt (the
 * image files the records use, relative to uploads/). Only the imported
 * records (ids starting b365 / a365) are exported.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');

const { EJSON } = mongoose.mongo.BSON;
const outDir = process.argv[2];
if (!outDir) {
  console.error('usage: node src/scripts/export-catalog.js <out-dir>');
  process.exit(1);
}

const idRange = (prefix) => ({
  $gte: new mongoose.Types.ObjectId(prefix.padEnd(24, '0')),
  $lte: new mongoose.Types.ObjectId(prefix.padEnd(24, 'f')),
});

async function main() {
  await connectDatabase();
  const db = mongoose.connection.db;

  const businesses = await db.collection('businesses').find({ _id: idRange('b365') }).toArray();
  const products = await db.collection('products').find({ _id: idRange('a365') }).toArray();
  const catIds = [...new Set(businesses.map((b) => String(b.category_id)).filter((v) => v && v !== 'undefined'))];
  const categories = await db
    .collection('categories')
    .find({ _id: { $in: catIds.map((id) => new mongoose.Types.ObjectId(id)) } })
    .project({ name: 1, subtitle: 1, status: 1, sort_order: 1 })
    .toArray();

  const images = new Set();
  for (const doc of [...businesses, ...products]) {
    if (doc.image && /^prod(-nobg)?\//.test(doc.image)) images.add(doc.image);
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, 'catalog.json'),
    EJSON.stringify({ exportedAt: new Date(), categories, businesses, products }, { relaxed: false }),
  );
  fs.writeFileSync(path.join(outDir, 'images.txt'), [...images].sort().join('\n'));

  console.log(`categories ${categories.length}, shops ${businesses.length}, products ${products.length}, images ${images.size}`);
}

main()
  .catch((e) => {
    console.error(e.message || e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
