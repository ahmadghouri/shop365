const mongoose = require('mongoose');
const { OrderStatus } = require('../../common/enums');

const orderSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // The shop of this order (one order per shop). Older orders have none and are not
  // visible to the POS partner API.
  business_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', default: null },
  rider_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider', default: null },
  total_price: { type: Number, required: true },
  delivery_fee: { type: Number, default: 0 },
  status: { type: String, enum: Object.values(OrderStatus), default: OrderStatus.PENDING },
  voucher_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher' },
  // Discount taken off this order, and who bears it. "platform" (referral
  // vouchers): Shop365 owes the shop this amount. "shop": the shop's own voucher.
  voucher_discount: { type: Number, default: 0 },
  discount_paid_by: { type: String, enum: ['shop', 'platform', null], default: null },
  cancel_reason: { type: String, default: null },
  // Set once tracked stock was put back after a cancel, so it is never put back twice.
  stock_restored: { type: Boolean, default: false },
  // Who delivers this order:
  //   restaurant — the business's own riders (the business assigns one)
  //   platform   — the open pool of platform riders (business has no riders,
  //                the address is outside its riders' radius, or it sent the
  //                order to the platform manually)
  // Older orders have no value and are treated as platform.
  delivery_mode: { type: String, enum: ['restaurant', 'platform'], default: null },
  // Last time a rider dropped this delivery. While `status` is "pending" the
  // restaurant (and the admin, for platform riders) must decide: cancel the
  // order, assign another rider, or send it to platform riders.
  rider_cancel: {
    rider_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Rider', default: null },
    rider_name: { type: String, default: '' },
    rider_kind: { type: String, enum: ['restaurant', 'platform', null], default: null },
    reason: { type: String, default: '' },
    at: { type: Date, default: null },
    status: { type: String, enum: ['pending', 'resolved', null], default: null },
    // what was decided: cancelled | reassigned | platform
    resolution: { type: String, default: '' },
  },
  // Address the customer chose at checkout.
  address_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Address', default: null },
  // How the customer pays. Online methods (JazzCash / bank) carry a screenshot
  // of the transfer for the shop to check.
  payment_method: { type: String, enum: ['cod', 'jazzcash', 'meezan'], default: 'cod' },
  payment_screenshot: { type: String, default: null },
  // When the order is expected to arrive. Set at placement and recalculated on
  // each status transition so the tracking screen can show a real ETA.
  estimated_delivery_at: { type: Date, default: null },
  // When it actually arrived (set once the order reaches "delivered").
  delivered_at: { type: Date, default: null },
  // Rider's progress before pickup (the order status itself doesn't change):
  //   accepted — a rider took the order and is heading to the shop
  //   at_shop  — the rider is waiting at the shop
  // From "picked_up" on, the order status tells the story.
  rider_stage: { type: String, enum: ['accepted', 'at_shop', null], default: null },
  rider_accepted_at: { type: Date, default: null },
  // Cash the rider collected from the customer (cash on delivery).
  cash_collected: { type: Number, default: null },
  // What the rider earned for this delivery, fixed at the moment of delivery
  // (so later fee changes never rewrite a rider's past earnings).
  rider_earning: { type: Number, default: null },
  // Set when the rider on this delivery stopped sending location (alert sent);
  // cleared as soon as a location update arrives again.
  rider_silent_at: { type: Date, default: null },
  status_history: [{
    status: { type: String },
    at: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

orderSchema.index({ user_id: 1 });
orderSchema.index({ createdAt: -1 });
// Rider app: "my orders" and the platform pool
orderSchema.index({ rider_id: 1, status: 1 });
orderSchema.index({ status: 1, delivery_mode: 1 });
// POS partner API: order cursor and stock pushes
orderSchema.index({ business_id: 1, updatedAt: 1, _id: 1 });
orderSchema.index({ business_id: 1, createdAt: 1 });

orderSchema.set('toJSON', {
  transform: (doc, ret) => { delete ret.__v; return ret; },
});

module.exports = mongoose.model('Order', orderSchema);
