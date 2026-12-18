const mongoose = require('mongoose');

// Single document, edited from the admin panel.
const referralSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'referral' },
  // Off = codes stop working and no rewards are given.
  enabled: { type: Boolean, default: true },
  // Voucher for the customer who invited (Rs)
  reward_amount: { type: Number, default: 100, min: 0 },
  // Welcome voucher for the invited friend (Rs)
  friend_amount: { type: Number, default: 100, min: 0 },
  // Smallest order that earns the reward, and that the vouchers can be used on (Rs)
  min_order_amount: { type: Number, default: 500, min: 0 },
  // Most rewards one customer can earn in a calendar month
  monthly_limit: { type: Number, default: 10, min: 0 },
  voucher_valid_days: { type: Number, default: 30, min: 1 },
}, { timestamps: true });

module.exports = mongoose.model('ReferralSettings', referralSettingsSchema);
