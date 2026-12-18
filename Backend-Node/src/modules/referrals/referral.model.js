const mongoose = require('mongoose');

// One row per invited friend: who invited them and what happened to the reward.
const referralSchema = new mongoose.Schema({
  referrer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // unique: a customer can be invited only once
  referred_user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  code: { type: String, required: true },
  //   pending  — friend signed up, no qualifying order delivered yet
  //   rewarded — the inviter got their voucher
  //   capped   — friend ordered, but the inviter had reached the monthly limit
  status: { type: String, enum: ['pending', 'rewarded', 'capped'], default: 'pending' },
  // What was promised at signup, so later settings changes don't rewrite it.
  reward_amount: { type: Number, required: true },
  min_order_amount: { type: Number, default: 0 },
  // The delivered order that completed this referral.
  order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  completed_at: { type: Date, default: null },
}, { timestamps: true });

referralSchema.index({ referrer_id: 1, status: 1, completed_at: -1 });

module.exports = mongoose.model('Referral', referralSchema);
