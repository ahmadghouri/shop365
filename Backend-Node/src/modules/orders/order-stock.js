/**
 * Online stock of POS-tracked items in the order flow (POS repo
 * docs/SHOP365-AGENT-GUIDE.md, 6.4). The target of a line is the chosen size if there is
 * one, else the product. Untracked targets are never touched, so they sell exactly as
 * before. No transactions (the database is standalone): every write is a guarded update,
 * and a failed placement undoes its own decrements.
 */
const mongoose = require('mongoose');
const Product = require('../products/product.model');
const Order = require('./order.model');
const OrderItem = require('./order-item.model');

const conflict = (message) => Object.assign(new Error(message), { statusCode: 409 });

const targetKey = (productId, sizeId) => `${productId}:${sizeId || ''}`;

/** The size id of an order or cart line (`variant.id`), or null when it has no real size. */
const lineSizeId = (variant) =>
  variant?.id && mongoose.isValidObjectId(variant.id) ? String(variant.id) : null;

/**
 * Stock facts of one target of a loaded product.
 * @returns {{ productId: string, sizeId: string|null, tracked: boolean, stock: number, label: string }}
 */
function stockTarget(product, sizeId) {
  const size = sizeId ? (product.sizes || []).find((s) => String(s._id) === String(sizeId)) : null;
  const item = sizeId ? size : product;
  const title = product.title || 'This item';
  return {
    productId: String(product._id),
    sizeId: sizeId ? String(sizeId) : null,
    tracked: Boolean(item?.track_stock),
    stock: Number(item?.stock_quantity) || 0,
    label: size ? `${title} (${size.name})` : title,
  };
}

function outOfStockMessage(label, left) {
  return left > 0 ? `${label} is out of stock. Only ${left} left.` : `${label} is out of stock.`;
}

/** Takes `quantity` of a tracked target if that much is left. True when it was taken. */
async function decrement({ productId, sizeId, quantity }) {
  const result = sizeId
    ? await Product.updateOne(
        {
          _id: productId,
          sizes: {
            $elemMatch: { _id: sizeId, track_stock: true, stock_quantity: { $gte: quantity } },
          },
        },
        { $inc: { 'sizes.$.stock_quantity': -quantity } }
      )
    : await Product.updateOne(
        { _id: productId, track_stock: true, stock_quantity: { $gte: quantity } },
        { $inc: { stock_quantity: -quantity } }
      );
  return result.modifiedCount === 1;
}

/** Puts quantities back on targets that are still tracked (an unlinked item is skipped). */
async function putBack(entries) {
  const ops = entries
    .filter((e) => e.quantity > 0)
    .map(({ productId, sizeId, quantity }) => ({
      updateOne: sizeId
        ? {
            filter: { _id: productId, sizes: { $elemMatch: { _id: sizeId, track_stock: true } } },
            update: { $inc: { 'sizes.$.stock_quantity': quantity } },
          }
        : {
            filter: { _id: productId, track_stock: true },
            update: { $inc: { stock_quantity: quantity } },
          },
    }));
  if (ops.length) await Product.bulkWrite(ops, { ordered: false });
}

/**
 * Takes stock for every tracked target of `lines` ({ product, sizeId, quantity }), lines of
 * the same target added up first. On any shortage it undoes what it took and throws 409.
 * @returns {Promise<{ taken: Array, keys: Set<string> }>} what was taken, to undo or mark
 */
async function takeStock(lines) {
  const targets = new Map();
  for (const { product, sizeId, quantity } of lines) {
    const target = stockTarget(product, sizeId);
    if (!target.tracked) continue;
    const key = targetKey(target.productId, target.sizeId);
    const entry = targets.get(key) || { ...target, quantity: 0 };
    entry.quantity += quantity;
    targets.set(key, entry);
  }

  const taken = [];
  for (const [key, target] of targets) {
    if (await decrement(target)) {
      taken.push({ key, ...target });
      continue;
    }
    // Not taken: read the target again to tell "not enough" from "no longer tracked".
    const fresh = await Product.findById(target.productId).lean();
    const now = fresh ? stockTarget(fresh, target.sizeId) : null;
    if (now && !now.tracked) continue;
    await putBack(taken);
    throw conflict(outOfStockMessage(target.label, now ? now.stock : 0));
  }
  return { taken, keys: new Set(taken.map((t) => t.key)) };
}

/**
 * Puts the tracked stock of a cancelled order back, exactly once (also when two cancels
 * race), and never for an order that was delivered.
 */
async function restockCancelledOrder(orderId) {
  const claimed = await Order.updateOne(
    {
      _id: orderId,
      status: 'cancelled',
      stock_restored: { $ne: true },
      delivered_at: null,
      'status_history.status': { $ne: 'delivered' },
    },
    { $set: { stock_restored: true } }
  );
  if (!claimed.modifiedCount) return;

  const lines = await OrderItem.find({ order_id: orderId, stock_decremented: true })
    .select('product_id variant quantity')
    .lean();
  await putBack(
    lines.map((line) => ({
      productId: line.product_id,
      sizeId: lineSizeId(line.variant),
      quantity: line.quantity,
    }))
  );
}

module.exports = {
  targetKey,
  lineSizeId,
  stockTarget,
  outOfStockMessage,
  takeStock,
  putBack,
  restockCancelledOrder,
};
