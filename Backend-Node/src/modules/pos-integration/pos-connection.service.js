const mongoose = require('mongoose');
const PosConnection = require('./pos-connection.model');
const Business = require('../businesses/business.model');
const Product = require('../products/product.model');
const logger = require('../../config/logger');
const { generateKey } = require('./pos-key');

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

/** The business, or a 404. Sub-businesses can connect too: one key per Business. */
async function findBusiness(businessId) {
  if (!businessId || !mongoose.isValidObjectId(businessId)) {
    throw httpError(404, 'Provider not found');
  }
  const business = await Business.findById(businessId).select('name').lean();
  if (!business) throw httpError(404, 'Provider not found');
  return business;
}

const loadConnection = (businessId) =>
  PosConnection.findOne({ business_id: businessId }).populate('allowed_by', 'name').lean();

function logAction(action, businessId, actor) {
  logger.info({ pos_connection: action, business_id: String(businessId), by: String(actor._id) });
}

/** Fields both the admin and the provider may see. Never the key or its hash. */
function toView(connection) {
  const allowedBy = connection?.allowed_by;
  return {
    allowed: Boolean(connection?.allowed),
    allowed_by: allowedBy?._id ? { id: String(allowedBy._id), name: allowedBy.name ?? '' } : null,
    allowed_at: connection?.allowed_at ?? null,
    disallowed_at: connection?.disallowed_at ?? null,
    connected: Boolean(connection?.key_prefix),
    key_prefix: connection?.key_prefix ?? null,
    key_created_at: connection?.key_created_at ?? null,
    disconnected_at: connection?.disconnected_at ?? null,
    last_seen_at: connection?.last_seen_at ?? null,
  };
}

// ---- Super admin: only the on/off switch ----

async function getForAdmin(businessId) {
  await findBusiness(businessId);
  return toView(await loadConnection(businessId));
}

/**
 * Switches POS on or off for a provider. Off keeps the provider's key but the POS gets
 * 403 POS_CONNECTION_PAUSED at once; on again lets the same key work.
 */
async function setAllowed(businessId, allowed, actor) {
  await findBusiness(businessId);
  const now = new Date();
  // Only a real change moves the dates: switching on twice keeps the first allowed_at.
  const update = allowed
    ? { $set: { allowed: true, allowed_by: actor._id, allowed_at: now, disallowed_at: null } }
    : { $set: { allowed: false, disallowed_at: now } };
  await PosConnection.updateOne(
    { business_id: businessId, allowed: { $ne: allowed } },
    { ...update, $setOnInsert: { business_id: businessId } },
    { upsert: true }
  ).catch((error) => {
    // The upsert met an existing record that already has this value: nothing to change.
    if (error.code !== 11000) throw error;
  });
  logAction(allowed ? 'allow' : 'disallow', businessId, actor);
  return toView(await loadConnection(businessId));
}

// ---- Provider: its own business only ----

async function getOwn(businessId) {
  await findBusiness(businessId);
  return toView(await loadConnection(businessId));
}

/**
 * Makes a key for the provider's POS: `replace: false` only when there is none (Connect),
 * `replace: true` only when there is one (New key; the old key stops at once).
 * Needs the admin's switch on. Returns the view and the key, shown once.
 */
async function issueKey(businessId, actor, { replace }) {
  await findBusiness(businessId);
  const { key, prefix, hash } = generateKey();
  const updated = await PosConnection.findOneAndUpdate(
    { business_id: businessId, allowed: true, key_prefix: { $exists: replace } },
    {
      $set: {
        key_prefix: prefix,
        key_hash: hash,
        key_created_by: actor._id,
        key_created_at: new Date(),
        disconnected_at: null,
        last_seen_at: null,
      },
    },
    { returnDocument: 'after' }
  );
  if (!updated) {
    const current = await PosConnection.findOne({ business_id: businessId }).lean();
    if (!current?.allowed) {
      throw httpError(403, 'Shop365 has not switched on POS for your shop. Ask the Shop365 admin.');
    }
    throw httpError(
      409,
      replace ? 'Connect your POS first' : 'Your POS already has a key. Make a new key instead'
    );
  }
  logAction(replace ? 'new_key' : 'connect', businessId, actor);
  return { connection: toView(await loadConnection(businessId)), key };
}

/** Removes the key: the POS stops at once. Allowed even while the admin's switch is off. */
/**
 * Without a POS nothing sends stock any more: tracked items would sell down to 0 and stay
 * there. They go back to selling as before; pos_ref, sku and barcode are kept for relinking.
 */
function stopStockTracking(businessId) {
  return Product.updateMany(
    { business_id: businessId },
    {
      $set: {
        track_stock: false,
        stock_quantity: null,
        'sizes.$[].track_stock': false,
        'sizes.$[].stock_quantity': null,
      },
    }
  );
}

async function disconnect(businessId, actor) {
  await findBusiness(businessId);
  const removed = await PosConnection.updateOne(
    { business_id: businessId, key_prefix: { $exists: true } },
    { $set: { disconnected_at: new Date() }, $unset: { key_prefix: 1, key_hash: 1 } }
  );
  if (removed.modifiedCount > 0) {
    await stopStockTracking(businessId);
  }
  logAction('disconnect', businessId, actor);
  return toView(await loadConnection(businessId));
}

module.exports = {
  getForAdmin,
  setAllowed,
  getOwn,
  connect: (businessId, actor) => issueKey(businessId, actor, { replace: false }),
  newKey: (businessId, actor) => issueKey(businessId, actor, { replace: true }),
  disconnect,
};
