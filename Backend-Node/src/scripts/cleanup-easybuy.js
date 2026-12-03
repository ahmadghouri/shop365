/**
 * One-off cleanup of the removed EasyBuy feature's leftover data.
 *
 *   npm run cleanup:easybuy            → dry run: only prints what it WOULD change
 *   npm run cleanup:easybuy -- --apply → makes the changes
 *
 * What it does:
 *  1. EasyBuy products (type "easy_buy"):
 *       - never ordered            → deleted
 *       - used in a past order     → soft-deleted (deleted_at), so order
 *                                    history still shows the item
 *  2. Removes those products from carts and grocery lists.
 *  3. Clears the old `easy_buy_id` field on products and `points` on users.
 *  4. Drops the `easybuys` collection.
 *
 * Uses the raw collections (not the models) because the EasyBuy model and
 * these fields no longer exist in the code. Safe to run more than once.
 */
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');

const APPLY = process.argv.includes('--apply');

async function run() {
  await connectDatabase();
  const db = mongoose.connection.db;
  const col = (name) => db.collection(name);
  const exists = async (name) => (await db.listCollections({ name }).toArray()).length > 0;

  console.log(APPLY ? '\n=== APPLYING CHANGES ===\n' : '\n=== DRY RUN (nothing is changed; add --apply) ===\n');

  // 1. EasyBuy products, split by whether any order used them
  const easyIds = (await col('products').find({ type: 'easy_buy' }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
  const orderedIds = easyIds.length
    ? await col('orderitems').distinct('product_id', { product_id: { $in: easyIds } })
    : [];
  const ordered = new Set(orderedIds.map(String));
  const toDelete = easyIds.filter((id) => !ordered.has(String(id)));
  const toHide = easyIds.filter((id) => ordered.has(String(id)));

  // 2. Where those products still sit
  const cartRows = easyIds.length ? await col('carts').countDocuments({ product_id: { $in: easyIds } }) : 0;
  const listsWithThem = easyIds.length && (await exists('monthlygrocerycards'))
    ? await col('monthlygrocerycards').countDocuments({ 'items.product_id': { $in: easyIds } })
    : 0;

  // 3. Old fields
  const productsWithEasyId = await col('products').countDocuments({ easy_buy_id: { $exists: true } });
  const usersWithPoints = await col('users').countDocuments({ points: { $exists: true } });

  // 4. Old collection
  const hasEasyBuys = await exists('easybuys');
  const easyBuyDocs = hasEasyBuys ? await col('easybuys').countDocuments() : 0;

  console.log(`EasyBuy products found:            ${easyIds.length}`);
  console.log(`  → delete (never ordered):        ${toDelete.length}`);
  console.log(`  → hide (used in past orders):    ${toHide.length}`);
  console.log(`Cart rows with them:               ${cartRows}`);
  console.log(`Grocery lists containing them:     ${listsWithThem}`);
  console.log(`Products with old easy_buy_id:     ${productsWithEasyId}`);
  console.log(`Users with old points field:       ${usersWithPoints}`);
  console.log(`"easybuys" collection:             ${hasEasyBuys ? `${easyBuyDocs} documents → drop` : 'not present'}`);

  if (!APPLY) {
    console.log('\nDry run only. Re-run with --apply to make these changes.');
    return;
  }

  const now = new Date();
  if (cartRows) await col('carts').deleteMany({ product_id: { $in: easyIds } });
  if (listsWithThem) {
    await col('monthlygrocerycards').updateMany(
      { 'items.product_id': { $in: easyIds } },
      { $pull: { items: { product_id: { $in: easyIds } } } },
    );
  }
  if (toDelete.length) await col('products').deleteMany({ _id: { $in: toDelete } });
  if (toHide.length) {
    await col('products').updateMany(
      { _id: { $in: toHide }, deleted_at: null },
      { $set: { deleted_at: now } },
    );
  }
  if (productsWithEasyId) await col('products').updateMany({ easy_buy_id: { $exists: true } }, { $unset: { easy_buy_id: '' } });
  if (usersWithPoints) await col('users').updateMany({ points: { $exists: true } }, { $unset: { points: '' } });
  if (hasEasyBuys) await col('easybuys').drop();

  console.log('\nDone. EasyBuy data cleaned up.');
}

run()
  .catch((err) => {
    console.error('Cleanup failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
