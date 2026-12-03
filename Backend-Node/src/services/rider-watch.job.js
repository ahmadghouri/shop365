/**
 * Silent-rider watch: every minute, find deliveries in progress whose rider has
 * stopped sending location (phone off, app killed, no signal). For each one,
 * once: warn the shop staff and ping the rider. The flag (order.rider_silent_at)
 * is cleared as soon as the rider reports a location again.
 */
const cron = require('node-cron');
const logger = require('../config/logger');
const Order = require('../modules/orders/order.model');
const OrderItem = require('../modules/orders/order-item.model');
const Rider = require('../modules/riders/rider.model');
const { OrderStatus } = require('../common/enums');
const { notifyBusinessStaff, emitToBusinessStaff, alertRider } = require('./socket.service');

const SILENT_AFTER_MS = 5 * 60 * 1000;
const IN_DELIVERY = [OrderStatus.PICKED_UP, OrderStatus.OUT_FOR_DELIVERY];

/** When the order entered its current delivery stage (falls back to updatedAt). */
function stageStartedAt(order) {
  const hist = (order.status_history || []).filter((h) => h.status === order.status);
  return hist.length ? new Date(hist[hist.length - 1].at) : new Date(order.updatedAt);
}

async function checkSilentRiders(now = new Date()) {
  const cutoff = new Date(now.getTime() - SILENT_AFTER_MS);
  const orders = await Order.find({
    status: { $in: IN_DELIVERY },
    rider_id: { $ne: null },
    rider_silent_at: null,
  })
    .select('rider_id status status_history updatedAt')
    .lean();
  if (!orders.length) return 0;

  const riders = await Rider.find({ _id: { $in: orders.map((o) => o.rider_id) } })
    .select('name location')
    .lean();
  const byId = new Map(riders.map((r) => [String(r._id), r]));

  let flagged = 0;
  for (const order of orders) {
    const rider = byId.get(String(order.rider_id));
    if (!rider) continue;
    const lastSeen = rider.location?.updated_at ? new Date(rider.location.updated_at) : null;
    // Give a fresh delivery the same grace period before calling it silent.
    const reference = lastSeen && lastSeen > stageStartedAt(order) ? lastSeen : stageStartedAt(order);
    if (lastSeen && lastSeen >= cutoff) continue;
    if (reference >= cutoff) continue;

    // Flag atomically so two server ticks never alert twice.
    const res = await Order.updateOne({ _id: order._id, rider_silent_at: null }, { $set: { rider_silent_at: now } });
    if (!res.modifiedCount) continue;
    flagged++;

    const ref = `#${String(order._id).slice(-6).toUpperCase()}`;
    const mins = Math.round((now - (lastSeen || reference)) / 60000);
    const item = await OrderItem.findOne({ order_id: order._id }).populate({ path: 'product_id', select: 'business_id' }).lean();
    const businessId = item?.product_id?.business_id;
    if (businessId) {
      notifyBusinessStaff(businessId, {
        type: 'rider_silent',
        title: 'Rider location lost ⚠️',
        body: `${rider.name || 'The rider'} hasn't sent a location for ${mins} min on order ${ref}. Try calling them.`,
        reference_id: order._id,
        reference_type: 'order',
      });
      emitToBusinessStaff(businessId, 'order_updated', { order_id: String(order._id) });
    }
    alertRider(order.rider_id, {
      title: 'Location not updating',
      body: `We can't see your location for order ${ref}. Keep the app open and location on.`,
      reference_id: order._id,
      reference_type: 'order',
    });
  }
  if (flagged) logger.warn(`Silent-rider watch: flagged ${flagged} deliver${flagged === 1 ? 'y' : 'ies'}`);
  return flagged;
}

function startRiderWatch() {
  cron.schedule('* * * * *', () => {
    checkSilentRiders().catch((err) => logger.error(`Silent-rider watch failed: ${err.message}`));
  });
  logger.info('Silent-rider watch started (every minute)');
}

module.exports = { startRiderWatch, checkSilentRiders, SILENT_AFTER_MS };
