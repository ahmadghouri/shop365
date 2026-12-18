const { customAlphabet } = require('nanoid');
const Referral = require('./referral.model');
const ReferralSettings = require('./referral-settings.model');
const User = require('../users/user.model');
const Voucher = require('../vouchers/voucher.model');
const { WEBSITE_URL } = require('../../config/env');
const logger = require('../../config/logger');
const { notifyUser } = require('../../services/socket.service');

const DAY_MS = 24 * 60 * 60 * 1000;
const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });
const normalizeCode = (code) => String(code || '').trim().toUpperCase();
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
const randomDigits = customAlphabet('0123456789');
// No 0/O or 1/I/L, which are easy to mix up.
const voucherSuffix = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 8);

/** Start of the current month in Pakistan (UTC+5, no daylight saving). */
function monthStart(now = new Date()) {
  const offset = 5 * 60 * 60 * 1000;
  const pk = new Date(now.getTime() + offset);
  return new Date(Date.UTC(pk.getUTCFullYear(), pk.getUTCMonth(), 1) - offset);
}

async function getSettings() {
  return (await ReferralSettings.findById('referral')) || new ReferralSettings();
}

async function updateSettings(changes) {
  const settings = await getSettings();
  settings.set(changes);
  return settings.save();
}

/** The customer's own invite code (e.g. ALI4821), created the first time it's needed. */
async function getOrCreateCode(user) {
  if (user.referral_code) return user.referral_code;
  const prefix = firstName(user.name).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'SHOP';

  for (let attempt = 0; attempt < 10; attempt++) {
    // Longer number after a few clashes, so common names never run out.
    const code = prefix + randomDigits(attempt < 4 ? 4 : 6);
    try {
      const updated = await User.findOneAndUpdate(
        { _id: user._id, referral_code: { $exists: false } },
        { $set: { referral_code: code } },
        { returnDocument: 'after' }
      );
      // null → another request just gave this user a code; use that one.
      return (updated || (await User.findById(user._id))).referral_code;
    } catch (error) {
      if (error.code !== 11000) throw error; // code already taken → try another
    }
  }
  throw new Error('Could not create a referral code');
}

const findReferrer = async (code) =>
  code ? User.findOne({ referral_code: code, deleted_at: null }) : null;

/**
 * Check the code typed at signup, before the account is created, so a typo can
 * be corrected. Returns null when there is nothing to apply.
 */
async function resolveSignupCode(rawCode) {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  const settings = await getSettings();
  if (!settings.enabled) return null;
  const referrer = await findReferrer(code);
  if (!referrer) {
    throw badRequest('This referral code is not valid. Please check it or leave it empty.');
  }
  return { code, referrer, settings };
}

/** A voucher only this customer can use, at any shop. Paid for by Shop365. */
function createPersonalVoucher(userId, amount, settings, source) {
  return Voucher.create({
    user_id: userId,
    code: `ref-${voucherSuffix()}`,
    source,
    discount_amount: amount,
    min_purchase_amount: settings.min_order_amount,
    expiry_date: new Date(Date.now() + settings.voucher_valid_days * DAY_MS),
  });
}

/** Link a new account to the customer who invited it, and give the welcome voucher. */
async function applySignup(user, { code, referrer, settings }) {
  await Referral.create({
    referrer_id: referrer._id,
    referred_user_id: user._id,
    code,
    reward_amount: settings.reward_amount,
    min_order_amount: settings.min_order_amount,
  });
  if (settings.friend_amount <= 0) return;

  const voucher = await createPersonalVoucher(
    user._id,
    settings.friend_amount,
    settings,
    'referral_welcome'
  );
  notifyUser(user._id, {
    type: 'general',
    title: `Welcome! Rs ${settings.friend_amount} off for you 🎁`,
    body: `Use code ${voucher.code.toUpperCase()} on an order of Rs ${settings.min_order_amount} or more.`,
    reference_id: voucher._id,
    reference_type: 'voucher',
  });
}

/**
 * Reward the inviter once the invited friend's first qualifying order is
 * delivered. Safe to call for every delivered order, any number of times.
 */
async function handleOrderDelivered(order) {
  const referral = await Referral.findOne({ referred_user_id: order.user_id, status: 'pending' });
  if (!referral) return;

  // Value of the products, before the voucher and without the delivery fee.
  const productsTotal =
    order.total_price - (order.delivery_fee || 0) + (order.voucher_discount || 0);
  if (productsTotal < referral.min_order_amount) return;

  const settings = await getSettings();
  if (!settings.enabled) return;

  const earnedThisMonth = await Referral.countDocuments({
    referrer_id: referral.referrer_id,
    status: 'rewarded',
    completed_at: { $gte: monthStart() },
  });
  const status = earnedThisMonth >= settings.monthly_limit ? 'capped' : 'rewarded';

  // Only one caller can move it out of "pending" → never rewarded twice.
  const claimed = await Referral.findOneAndUpdate(
    { _id: referral._id, status: 'pending' },
    { $set: { status, order_id: order._id, completed_at: new Date() } }
  );
  if (!claimed || status === 'capped' || referral.reward_amount <= 0) return;

  let voucher;
  try {
    voucher = await createPersonalVoucher(
      referral.referrer_id,
      referral.reward_amount,
      settings,
      'referral_reward'
    );
  } catch (error) {
    // Put it back so the friend's next delivered order can retry.
    await Referral.updateOne(
      { _id: referral._id },
      { $set: { status: 'pending', order_id: null, completed_at: null } }
    );
    throw error;
  }

  const friend = await User.findById(order.user_id).select('name');
  notifyUser(referral.referrer_id, {
    type: 'general',
    title: `You earned Rs ${referral.reward_amount} 🎉`,
    body: `${firstName(friend?.name) || 'Your friend'} received their order. Use code ${voucher.code.toUpperCase()} on your next one.`,
    reference_id: voucher._id,
    reference_type: 'voucher',
  });
}

/** Fire-and-forget wrapper: a referral problem must never block a delivery. */
function onOrderDelivered(order) {
  return handleOrderDelivered(order).catch((error) =>
    logger.error(`Referral reward failed for order ${order._id}: ${error.message}`)
  );
}

/** Everything the app's "Invite friends" page shows. */
async function getMyReferrals(user) {
  const [settings, code, referrals] = await Promise.all([
    getSettings(),
    getOrCreateCode(user),
    Referral.find({ referrer_id: user._id })
      .populate({ path: 'referred_user_id', select: 'name' })
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  const rewarded = referrals.filter((r) => r.status === 'rewarded');
  return {
    enabled: settings.enabled,
    code,
    link: `${WEBSITE_URL}/invite/${code}`,
    reward_amount: settings.reward_amount,
    friend_amount: settings.friend_amount,
    min_order_amount: settings.min_order_amount,
    monthly_limit: settings.monthly_limit,
    stats: {
      invited: referrals.length,
      pending: referrals.filter((r) => r.status === 'pending').length,
      rewarded: rewarded.length,
      rewarded_this_month: rewarded.filter((r) => r.completed_at >= monthStart()).length,
      total_earned: rewarded.reduce((sum, r) => sum + r.reward_amount, 0),
    },
    friends: referrals.map((r) => ({
      id: String(r._id),
      name: firstName(r.referred_user_id?.name) || 'Friend',
      status: r.status,
      reward_amount: r.status === 'rewarded' ? r.reward_amount : 0,
      joined_at: r.createdAt,
      completed_at: r.completed_at,
    })),
  };
}

/** Public check for the signup form and the invite link page. */
async function checkCode(rawCode) {
  const settings = await getSettings();
  const referrer = settings.enabled ? await findReferrer(normalizeCode(rawCode)) : null;
  if (!referrer) return { valid: false };
  return {
    valid: true,
    code: referrer.referral_code,
    invited_by: firstName(referrer.name),
    friend_amount: settings.friend_amount,
    min_order_amount: settings.min_order_amount,
  };
}

module.exports = {
  getSettings,
  updateSettings,
  resolveSignupCode,
  applySignup,
  onOrderDelivered,
  getMyReferrals,
  checkCode,
};
