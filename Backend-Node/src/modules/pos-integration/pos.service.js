/**
 * Business logic of the partner API (contract: POS repo docs/SHOP365-AGENT-GUIDE.md,
 * section 5). Success bodies are the exact contract shapes, not { status, message, data }.
 */
const mongoose = require('mongoose');
const Product = require('../products/product.model');
const Order = require('../orders/order.model');
const OrderItem = require('../orders/order-item.model');
const User = require('../users/user.model');
const Address = require('../addresses/address.model');
const Rider = require('../riders/rider.model');
const orderService = require('../orders/order.service');
const PosSyncLog = require('./pos-sync-log.model');
const { PosError } = require('./pos.errors');
const { targetKey, lineSizeId } = require('../orders/order-stock');

const iso = (date) => (date ? new Date(date).toISOString() : null);

const FIRST_PULL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Rupees to integer paisa. Rounds the decimal value, not its binary float
 * (12.345 rupees is 1235 paisa, although 12.345 * 100 is 1234.4999...).
 */
function toPaisa(rupees) {
  const value = Number(rupees);
  if (!Number.isFinite(value)) return 0;
  return Math.round(Number((value * 100).toFixed(6)));
}

const oid = (id) => new mongoose.Types.ObjectId(id);

/** GET /me */
function describeMe({ business, connection }) {
  return {
    business: { id: String(business._id), name: business.name, status: business.status },
    connection: { status: 'allowed', allowed_at: iso(connection.allowed_at) },
    server_time: new Date().toISOString(),
  };
}

// ---- GET /products ----

/** POS fields of a product or size, in the contract shape (missing values are null). */
function posFieldsOf(item) {
  const tracked = Boolean(item.track_stock);
  return {
    sku: item.sku ?? null,
    barcode: item.barcode ?? null,
    pos_ref: item.pos_ref ?? null,
    track_stock: tracked,
    stock_quantity: tracked ? (item.stock_quantity ?? 0) : null,
  };
}

function toPosProduct(product) {
  return {
    id: String(product._id),
    title: product.title ?? '',
    type: product.type ?? null,
    is_active: product.is_active !== false,
    price_paisa: toPaisa(product.price),
    ...posFieldsOf(product),
    sizes: (product.sizes || []).map((size) => ({
      id: String(size._id),
      name: size.name ?? '',
      price_paisa: toPaisa(size.price),
      ...posFieldsOf(size),
    })),
  };
}

/** The business's products for linking: same rule as the provider's own list, by _id. */
async function listProducts(businessId, { page, limit }) {
  const filter = { business_id: businessId, deleted_at: null, type: { $ne: 'easy_buy' } };
  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return { products: products.map(toPosProduct), pagination: { page, limit, total } };
}

// ---- PUT /products/links ----

const notFound = (index, item) =>
  new PosError(404, 'PRODUCT_NOT_FOUND', 'Product or size not found', {
    index,
    product_id: item.product_id,
    size_id: item.size_id,
  });

/** The `$set` of one link (`prefix` is '' for a product, 'sizes.$[s].' for a size). */
function linkUpdate(item, current, prefix) {
  const set = { [`${prefix}pos_ref`]: item.pos_ref, [`${prefix}track_stock`]: item.track_stock };
  if (item.sku !== undefined) set[`${prefix}sku`] = item.sku;
  if (item.barcode !== undefined) set[`${prefix}barcode`] = item.barcode;
  if (!item.track_stock) {
    set[`${prefix}stock_quantity`] = null;
  } else if (!current.track_stock) {
    // Out of stock until the POS's first stock push, which follows right after linking.
    set[`${prefix}stock_quantity`] = 0;
  }
  return set;
}

/** Links or unlinks items, all or nothing: everything is checked before one write. */
async function setLinks(businessId, links) {
  const ids = [...new Set(links.map((item) => item.product_id.toLowerCase()))];
  const products = await Product.find({
    _id: { $in: ids },
    business_id: businessId,
    deleted_at: null,
  }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const issues = [];
  let missing = null;
  const ops = links.map((item, index) => {
    const product = byId.get(item.product_id.toLowerCase());
    if (!product) {
      missing ??= notFound(index, item);
      return null;
    }
    const sizes = product.sizes || [];
    if (!item.size_id) {
      if (sizes.length) {
        issues.push({
          path: `links.${index}.size_id`,
          message: 'This product has sizes: size_id must name one of them',
        });
        return null;
      }
      return {
        updateOne: {
          filter: { _id: product._id, business_id: businessId },
          update: { $set: linkUpdate(item, product, '') },
        },
      };
    }
    const size = sizes.find((s) => String(s._id) === item.size_id.toLowerCase());
    if (!size) {
      missing ??= notFound(index, item);
      return null;
    }
    return {
      updateOne: {
        filter: { _id: product._id, business_id: businessId },
        update: { $set: linkUpdate(item, size, 'sizes.$[s].') },
        arrayFilters: [{ 's._id': size._id }],
      },
    };
  });

  if (issues.length) {
    throw new PosError(400, 'VALIDATION_ERROR', 'Validation failed', { issues });
  }
  if (missing) throw missing;

  await Product.bulkWrite(ops, { ordered: true });
  return { updated: links.length };
}

// ---- PUT /stock ----

/**
 * Quantity per item key (`productId:sizeId`) in this business's orders that are not
 * cancelled and were created at or after `since`, for the given products only.
 */
async function orderedSince(businessId, since, productIds) {
  const totals = new Map();
  if (!productIds.length) return totals;
  const orders = await Order.find({
    business_id: businessId,
    createdAt: { $gte: since },
    status: { $ne: 'cancelled' },
  })
    .select('_id')
    .lean();
  if (!orders.length) return totals;
  const lines = await OrderItem.find({
    order_id: { $in: orders.map((o) => o._id) },
    product_id: { $in: productIds },
  })
    .select('product_id variant quantity')
    .lean();
  for (const line of lines) {
    const key = targetKey(String(line.product_id), lineSizeId(line.variant));
    totals.set(key, (totals.get(key) || 0) + (Number(line.quantity) || 0));
  }
  return totals;
}

/** Lowers a tracked item by `quantity`, never below 0 (race guard of the stock push). */
function lowerStock(businessId, target, quantity) {
  const lowered = (path) => ({ $max: [0, { $subtract: [path, quantity] }] });
  const pipeline = { updatePipeline: true };
  if (!target.sizeId) {
    return Product.updateOne(
      { _id: target.productId, business_id: businessId, track_stock: true },
      [{ $set: { stock_quantity: lowered('$stock_quantity') } }],
      pipeline
    );
  }
  const sizeId = oid(target.sizeId);
  return Product.updateOne(
    {
      _id: target.productId,
      business_id: businessId,
      sizes: { $elemMatch: { _id: sizeId, track_stock: true } },
    },
    [
      {
        $set: {
          sizes: {
            $map: {
              input: '$sizes',
              as: 's',
              in: {
                $cond: [
                  { $and: [{ $eq: ['$$s._id', sizeId] }, { $eq: ['$$s.track_stock', true] }] },
                  { $mergeObjects: ['$$s', { stock_quantity: lowered('$$s.stock_quantity') }] },
                  '$$s',
                ],
              },
            },
          },
        },
      },
    ],
    pipeline
  );
}

/** Saves the answer for this sync_id; a parallel twin that saved first wins. */
async function remember(businessId, syncId, response) {
  try {
    await PosSyncLog.create({ business_id: businessId, sync_id: syncId, response });
    return response;
  } catch (error) {
    if (error.code !== 11000) throw error;
    const first = await PosSyncLog.findOne({ business_id: businessId, sync_id: syncId }).lean();
    return first ? first.response : response;
  }
}

/**
 * Sets online stock of tracked items. Each value is lowered by what this business sold
 * online since the POS last counted orders (`orders_seen_until`), so an order placed
 * between the POS's last pull and this push is never sold twice.
 */
async function setStock(businessId, { sync_id: syncId, orders_seen_until: seenUntil, items }) {
  // (a) Same sync_id within 24 h: the first answer, nothing applied again.
  const done = await PosSyncLog.findOne({ business_id: businessId, sync_id: syncId }).lean();
  if (done) return done.response;

  // (b) Orders placed from now on are handled by the race guard below.
  const t0 = new Date();

  // (c) Tracked targets of this business; everything else is skipped.
  const ids = [...new Set(items.map((item) => item.product_id.toLowerCase()))];
  const products = await Product.find({
    _id: { $in: ids },
    business_id: businessId,
    deleted_at: null,
  }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const targets = [];
  const skipped = [];
  for (const item of items) {
    const product = byId.get(item.product_id.toLowerCase());
    const sizeId = item.size_id ? item.size_id.toLowerCase() : null;
    const target = sizeId ? (product?.sizes || []).find((s) => String(s._id) === sizeId) : product;
    if (!target?.track_stock) {
      skipped.push({
        product_id: item.product_id,
        size_id: item.size_id,
        code: 'ITEM_NOT_TRACKED',
      });
      continue;
    }
    targets.push({ productId: String(product._id), sizeId, quantity: item.stock_quantity });
  }

  // (d) What was ordered online since the POS's count.
  const since = seenUntil ? new Date(seenUntil) : new Date(t0 - FIRST_PULL_WINDOW_MS);
  const productIds = [...new Set(targets.map((t) => oid(t.productId)))];
  const ordered = await orderedSince(businessId, since, productIds);

  // (e) Set (not add), only where the item is still tracked.
  const setOps = targets.map((t) => {
    const value = Math.max(0, t.quantity - (ordered.get(targetKey(t.productId, t.sizeId)) || 0));
    return t.sizeId
      ? {
          updateOne: {
            filter: {
              _id: t.productId,
              business_id: businessId,
              sizes: { $elemMatch: { _id: oid(t.sizeId), track_stock: true } },
            },
            update: { $set: { 'sizes.$.stock_quantity': value } },
          },
        }
      : {
          updateOne: {
            filter: { _id: t.productId, business_id: businessId, track_stock: true },
            update: { $set: { stock_quantity: value } },
          },
        };
  });
  if (setOps.length) await Product.bulkWrite(setOps, { ordered: false });

  // (f) Race guard: orders placed while this ran took stock from the value just
  // overwritten, so take theirs once more. May undersell until the next push, never oversells.
  const raced = await orderedSince(businessId, t0, productIds);
  await Promise.all(
    targets
      .map((t) => [t, raced.get(targetKey(t.productId, t.sizeId)) || 0])
      .filter(([, quantity]) => quantity > 0)
      .map(([t, quantity]) => lowerStock(businessId, t, quantity))
  );

  // (g) Remember the answer for retries.
  return remember(businessId, syncId, { applied: targets.length, skipped });
}

// ---- PUT /products/catalog ----

const toRupees = (paisa) => paisa / 100;

const catalogError = (item, code, message, extra = {}) => ({
  pos_product_ref: item.pos_product_ref,
  error: { code, message, ...extra },
});

/** The POS fields of a linked item, kept from `current` (stock) or new (out of stock). */
function trackedFields(size, current) {
  return {
    pos_ref: size.pos_ref,
    sku: size.sku ?? null,
    barcode: size.barcode ?? null,
    track_stock: current ? Boolean(current.track_stock) : true,
    stock_quantity: current ? (current.stock_quantity ?? null) : 0,
  };
}

/**
 * Applies the POS sizes to a product the POS manages. One size and no shop-made size: the
 * product itself is the item. Otherwise every POS size is a size; sizes the shop added by
 * hand (no pos_ref) stay, and POS sizes the POS no longer sends are removed. Matching sizes
 * keep their id and stock.
 */
function applyManagedSizes(product, sizes) {
  const byRef = new Map(
    (product.sizes || []).filter((size) => size.pos_ref).map((size) => [size.pos_ref, size])
  );
  const productLevel = product.pos_ref ? { pos_ref: product.pos_ref, item: product } : null;
  const currentOf = (ref) =>
    byRef.get(ref) ?? (productLevel?.pos_ref === ref ? productLevel.item : null);
  const shopSizes = (product.sizes || []).filter((size) => !size.pos_ref);

  if (sizes.length === 1 && shopSizes.length === 0) {
    const [only] = sizes;
    product.set(trackedFields(only, currentOf(only.pos_ref)));
    product.sizes = [];
    return;
  }

  const posSizes = sizes.map((size) => {
    const current = currentOf(size.pos_ref);
    const kept = current && current !== product ? { _id: current._id } : {};
    return {
      ...kept,
      name: size.name,
      price: toRupees(size.price_paisa),
      ...trackedFields(size, current),
    };
  });
  product.set({ pos_ref: null, sku: null, barcode: null, track_stock: false, stock_quantity: null });
  product.sizes = [...posSizes, ...shopSizes.map((size) => size.toObject())];
}

/** Hand-made product: only the names and prices of what the POS already links change. */
function applyLinkedPrices(product, sizes) {
  for (const size of sizes) {
    if (product.pos_ref === size.pos_ref) {
      product.price = toRupees(size.price_paisa);
      continue;
    }
    const target = (product.sizes || []).find((s) => s.pos_ref === size.pos_ref);
    if (target) target.price = toRupees(size.price_paisa);
  }
}

/** Hides a product the POS stopped selling online, and shows it again when it sells again. */
function applyVisibility(product, isActive) {
  if (!isActive && product.is_active) {
    product.is_active = false;
    product.pos_hidden = true;
  } else if (isActive && product.pos_hidden) {
    product.is_active = true;
    product.pos_hidden = false;
  }
}

/** The answer for one item: the product and where each POS size now lives. */
function catalogResult(item, product, created) {
  return {
    pos_product_ref: item.pos_product_ref,
    product_id: String(product._id),
    created,
    sizes: item.sizes.map((size) => {
      if (product.pos_ref === size.pos_ref) {
        return { pos_ref: size.pos_ref, size_id: null, linked: true };
      }
      const target = (product.sizes || []).find((s) => s.pos_ref === size.pos_ref);
      return {
        pos_ref: size.pos_ref,
        size_id: target ? String(target._id) : null,
        linked: Boolean(target),
      };
    }),
  };
}

/** A new product mirroring the POS product: hidden until the shop adds a photo and shows it. */
async function createCatalogProduct(businessId, item) {
  const product = new Product({
    title: item.title,
    description: item.title,
    type: item.type,
    price: toRupees(item.sizes[0].price_paisa),
    business_id: businessId,
    is_active: false,
    pos_product_ref: item.pos_product_ref,
    pos_managed: true,
  });
  applyManagedSizes(product, item.sizes);
  await product.save();
  return product;
}

async function syncCatalogItem(businessId, item) {
  const base = { business_id: businessId, deleted_at: null };
  let product = await Product.findOne({ ...base, pos_product_ref: item.pos_product_ref });
  if (!product && item.product_id) {
    product = await Product.findOne({ ...base, _id: item.product_id });
    if (!product) {
      return catalogError(item, 'PRODUCT_NOT_FOUND', 'Product not found', {
        product_id: item.product_id,
      });
    }
    if (product.pos_product_ref) {
      return catalogError(item, 'PRODUCT_TAKEN', 'Another POS product uses this product', {
        product_id: item.product_id,
      });
    }
  }

  const refs = item.sizes.map((size) => size.pos_ref);
  const clash = await Product.findOne({
    ...base,
    ...(product ? { _id: { $ne: product._id } } : {}),
    $or: [{ pos_ref: { $in: refs } }, { 'sizes.pos_ref': { $in: refs } }],
  })
    .select('_id')
    .lean();
  if (clash) {
    return catalogError(item, 'POS_REF_IN_USE', 'A size is linked to another product', {
      product_id: String(clash._id),
    });
  }

  if (!product) {
    try {
      return catalogResult(item, await createCatalogProduct(businessId, item), true);
    } catch (error) {
      // A parallel call made it first: update that one.
      if (error.code !== 11000) throw error;
      product = await Product.findOne({ ...base, pos_product_ref: item.pos_product_ref });
      if (!product) throw error;
    }
  }

  product.pos_product_ref = item.pos_product_ref;
  product.title = item.title;
  if (product.pos_managed) {
    product.type = item.type;
    product.price = toRupees(item.sizes[0].price_paisa);
    applyManagedSizes(product, item.sizes);
  } else {
    applyLinkedPrices(product, item.sizes);
  }
  applyVisibility(product, item.is_active);
  await product.save();
  return catalogResult(item, product, false);
}

/**
 * Creates or updates the shop's products from POS products, one item at a time, so one bad
 * item never blocks the rest. Photos, descriptions and discounts are never touched.
 */
async function syncCatalog(businessId, items) {
  const results = [];
  for (const item of items) {
    results.push(await syncCatalogItem(businessId, item));
  }
  return { items: results };
}

// ---- GET /orders ----

/** Orders are listed only once they are this old, so an in-flight write is never skipped. */
const SETTLE_MS = 5 * 1000;

const PAYMENT_METHODS = { cod: 'cash_on_delivery', jazzcash: 'jazzcash', meezan: 'meezan_bank' };

const joinAddress = (place) =>
  place
    ? [place.address, place.street, place.area, place.city]
        .map((part) => (typeof part === 'string' ? part.trim() : ''))
        .filter(Boolean)
        .join(', ')
    : '';

const byIdOf = (docs) => new Map(docs.map((doc) => [String(doc._id), doc]));

/** The current pos_ref of a line's product or size, or null. */
function linePosRef(product, sizeId) {
  if (!product) return null;
  if (!sizeId) return product.pos_ref ?? null;
  const size = (product.sizes || []).find((s) => String(s._id) === sizeId);
  return size?.pos_ref ?? null;
}

function toPosItem(line, product) {
  const sizeId = lineSizeId(line.variant);
  const quantity = Number(line.quantity) || 0;
  const unitPrice = toPaisa(line.price);
  return {
    id: String(line._id),
    product_id: String(line.product_id),
    size_id: sizeId,
    title: product && !product.deleted_at ? (product.title ?? '') : '',
    size_name: line.variant?.name ?? null,
    pos_ref: linePosRef(product, sizeId),
    quantity,
    unit_price_paisa: unitPrice,
    extras: (line.extras || []).map((extra) => ({
      name: extra.name ?? '',
      price_paisa: toPaisa(extra.price),
    })),
    line_total_paisa: unitPrice * quantity,
  };
}

/**
 * Orders in the contract shape. Items, users, addresses and products are loaded in one
 * query each, never per order.
 */
/** The rider on an order, if any: `stage` is the rider app's step before pickup. */
function riderOf(order, rider) {
  if (!order.rider_id) return null;
  return {
    id: String(order.rider_id),
    name: rider?.name ?? '',
    phone: rider?.phone_no ?? '',
    stage: order.rider_stage ?? null,
  };
}

async function serializeOrders(orders) {
  if (!orders.length) return [];
  const orderIds = orders.map((o) => o._id);
  const [lines, users, addresses, riders] = await Promise.all([
    OrderItem.find({ order_id: { $in: orderIds } })
      .sort({ _id: 1 })
      .lean(),
    User.find({ _id: { $in: orders.map((o) => o.user_id) } })
      .select('name phone_no address street area city')
      .lean(),
    Address.find({ _id: { $in: orders.map((o) => o.address_id).filter(Boolean) } }).lean(),
    Rider.find({ _id: { $in: orders.map((o) => o.rider_id).filter(Boolean) } })
      .select('name phone_no business_id')
      .lean(),
  ]);
  const ridersById = byIdOf(riders);
  const products = await Product.find({ _id: { $in: lines.map((l) => l.product_id) } })
    .select('title deleted_at pos_ref sizes._id sizes.pos_ref')
    .lean();
  const usersById = byIdOf(users);
  const addressesById = byIdOf(addresses);
  const productsById = byIdOf(products);
  const linesByOrder = new Map();
  for (const line of lines) {
    const key = String(line.order_id);
    if (!linesByOrder.has(key)) linesByOrder.set(key, []);
    linesByOrder.get(key).push(line);
  }

  return orders.map((order) => {
    const id = String(order._id);
    const user = usersById.get(String(order.user_id));
    const address = joinAddress(addressesById.get(String(order.address_id))) || joinAddress(user);
    const items = (linesByOrder.get(id) || []).map((line) =>
      toPosItem(line, productsById.get(String(line.product_id)))
    );
    const deliveryFee = toPaisa(order.delivery_fee);
    const total = toPaisa(order.total_price);
    // Older orders have no voucher_discount: what the lines and fee add up to above the total.
    const voucherDiscount =
      order.voucher_discount == null
        ? Math.max(0, items.reduce((sum, i) => sum + i.line_total_paisa, 0) + deliveryFee - total)
        : toPaisa(order.voucher_discount);
    const method = order.payment_method || 'cod';
    return {
      id,
      number: `S365-${id.slice(-6).toUpperCase()}`,
      status: order.status,
      created_at: iso(order.createdAt),
      updated_at: iso(order.updatedAt),
      customer: {
        name: user?.name ?? '',
        phone: user?.phone_no ?? '',
        address,
      },
      delivery_mode: order.delivery_mode || 'platform',
      rider: riderOf(order, ridersById.get(String(order.rider_id))),
      delivery_fee_paisa: deliveryFee,
      voucher_discount_paisa: voucherDiscount,
      total_paisa: total,
      payment: { method: PAYMENT_METHODS[method] ?? String(method).toLowerCase() },
      items,
      status_history: (order.status_history || []).map((entry) => ({
        status: entry.status,
        at: iso(entry.at),
      })),
      cancel_reason: order.cancel_reason ?? null,
    };
  });
}

/**
 * Orders of this business whose updatedAt moved after the cursor, oldest first by
 * (updatedAt, _id), only once they are SETTLE_MS old.
 */
async function listOrders(businessId, { updated_since: updatedSince, after_id: afterId, limit }) {
  const settled = new Date(Date.now() - SETTLE_MS);
  const since = updatedSince ? new Date(updatedSince) : null;

  const filter = { business_id: businessId, updatedAt: { $lte: settled } };
  if (!since) {
    filter.updatedAt.$gte = new Date(Date.now() - FIRST_PULL_WINDOW_MS);
  } else if (!afterId) {
    filter.updatedAt.$gte = since;
  } else {
    filter.$or = [{ updatedAt: { $gt: since } }, { updatedAt: since, _id: { $gt: oid(afterId) } }];
  }

  const rows = await Order.find(filter)
    .sort({ updatedAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);

  let nextCursor;
  if (page.length) {
    const last = page[page.length - 1];
    nextCursor = { updated_since: iso(last.updatedAt), after_id: String(last._id) };
  } else if (!since || settled > since) {
    // Nothing up to the settle point: the POS can start from there next time.
    nextCursor = { updated_since: iso(settled), after_id: null };
  } else {
    nextCursor = { updated_since: iso(since), after_id: afterId ?? null };
  }

  return { orders: await serializeOrders(page), next_cursor: nextCursor, has_more: hasMore };
}

// ---- PUT /orders/:id/status ----

/** The statuses each POS move may start from. */
const ALLOWED_FROM = {
  confirmed: ['pending'],
  preparing: ['confirmed'],
  cancelled: ['pending', 'confirmed', 'preparing'],
};

const orderNotFound = () => new PosError(404, 'ORDER_NOT_FOUND', 'Order not found');

// ---- Riders: GET /riders, PUT /orders/:id/rider, PUT /orders/:id/send-to-platform ----

/** Active statuses in which a rider is busy with an order. */
const RIDER_BUSY_STATUSES = ['pending', 'confirmed', 'preparing', 'picked_up', 'out_for_delivery'];

/** The shop's active riders, with whether each is online and already on a delivery. */
async function listRiders(businessId) {
  const riders = await Rider.find({ business_id: businessId, status: 'active', deleted_at: null })
    .select('name phone_no is_online')
    .sort({ name: 1 })
    .lean();
  const busy = await Order.find({
    rider_id: { $in: riders.map((rider) => rider._id) },
    status: { $in: RIDER_BUSY_STATUSES },
  })
    .select('rider_id')
    .lean();
  const busyIds = new Set(busy.map((order) => String(order.rider_id)));
  return {
    riders: riders.map((rider) => ({
      id: String(rider._id),
      name: rider.name,
      phone: rider.phone_no ?? '',
      is_online: rider.is_online !== false,
      busy: busyIds.has(String(rider._id)),
    })),
  };
}

/** The order of this business, read again as stored, in the contract shape. */
async function serializedOrder(orderId) {
  const stored = await Order.findById(orderId).lean();
  const [serialized] = await serializeOrders([stored]);
  return serialized;
}

async function assertOwnOrder(businessId, orderId) {
  if (!/^[0-9a-fA-F]{24}$/.test(String(orderId))) throw orderNotFound();
  const exists = await Order.exists({ _id: orderId, business_id: businessId });
  if (!exists) throw orderNotFound();
}

/** The order service's errors (Error with statusCode) as partner API errors. */
function asRiderError(error, code) {
  if (!error?.statusCode) return error;
  if (error.statusCode === 404 || error.statusCode === 403) return orderNotFound();
  return new PosError(409, code, error.message);
}

/** Gives a "preparing" order to one of the shop's own riders (same rules as the provider panel). */
async function assignOrderRider(businessId, orderId, riderId) {
  await assertOwnOrder(businessId, orderId);
  try {
    await orderService.assignRider(orderId, riderId, businessId);
  } catch (error) {
    throw asRiderError(error, 'RIDER_NOT_ALLOWED');
  }
  return serializedOrder(orderId);
}

/** Hands an order not yet picked up to the Shop365 platform riders. */
async function sendOrderToPlatform(businessId, orderId) {
  await assertOwnOrder(businessId, orderId);
  try {
    await orderService.sendToPlatform(orderId, businessId);
  } catch (error) {
    throw asRiderError(error, 'ORDER_STATUS_NOT_ALLOWED');
  }
  return serializedOrder(orderId);
}

/**
 * Moves an order of this business through the normal status change (same notifications,
 * sockets, rider alerts and restock), guarded atomically by the allowed "from" statuses.
 */
async function changeOrderStatus(businessId, orderId, { status, reason }) {
  if (!/^[0-9a-fA-F]{24}$/.test(String(orderId))) throw orderNotFound();

  const order = await orderService.updateOrderStatus(orderId, status, {
    from: ALLOWED_FROM[status],
    businessId,
    reason: status === 'cancelled' ? reason.trim() : undefined,
  });
  if (!order) {
    const current = await Order.findOne({ _id: orderId, business_id: businessId })
      .select('status')
      .lean();
    if (!current) throw orderNotFound();
    throw new PosError(
      409,
      'ORDER_STATUS_NOT_ALLOWED',
      `An order that is ${current.status} cannot move to ${status}`,
      { current: current.status }
    );
  }

  // Read again as stored (lean, no defaults), with what the restock after a cancel wrote.
  const stored = await Order.findById(order._id).lean();
  const [serialized] = await serializeOrders([stored]);
  return serialized;
}

module.exports = {
  describeMe,
  listProducts,
  setLinks,
  setStock,
  syncCatalog,
  listRiders,
  assignOrderRider,
  sendOrderToPlatform,
  listOrders,
  changeOrderStatus,
  toPaisa,
};
