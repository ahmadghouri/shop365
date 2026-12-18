const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema({
  // Shop vouchers belong to one shop. Personal vouchers (referral rewards) have
  // a user_id instead: only that customer can use them, once, at any shop.
  business_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Business',
    required: function () { return !this.user_id; },
  },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  source: { type: String, enum: ['referral_reward', 'referral_welcome'] },
  code: { type: String, required: true, unique: true, lowercase: true },
  discount_amount: { type: Number, required: true },
  expiry_date: { type: Date },
  is_used: { type: Boolean, default: false },
  min_purchase_amount: { type: Number, default: 0 },
  deleted_at: { type: Date },
}, { timestamps: true });

voucherSchema.index({ business_id: 1 });
voucherSchema.index({ user_id: 1 });
voucherSchema.set('toJSON', {
  transform: (doc, ret) => { ret.id = String(ret._id); delete ret.__v; return ret; },
});

module.exports = mongoose.model('Voucher', voucherSchema);
