const Voucher = require('./voucher.model');
const Cart = require('../cart/cart.model');
const VoucherUsage = require('./voucher-usage.model');
const { successResponse } = require('../../utils/api-response');
const { resolveOptions, unitPrice } = require('../orders/pricing');
const { priceVoucher } = require('./voucher.service');

async function store(req, res, next) {
  try {
    const voucher = await Voucher.create(req.body);
    successResponse(res, voucher, 'Voucher created successfully');
  } catch (error) { next(error); }
}

/** Usable referral vouchers of the logged-in customer, the soonest to expire first. */
async function myVouchers(req, res, next) {
  try {
    const vouchers = await Voucher.find({
      user_id: req.user._id,
      is_used: false,
      deleted_at: null,
      expiry_date: { $gt: new Date() },
    }).sort({ expiry_date: 1 });
    successResponse(res, vouchers, 'Vouchers retrieved successfully');
  } catch (error) { next(error); }
}

/** Preview of a voucher on the cart, priced exactly like the order will be. */
async function applyVoucher(req, res, next) {
  try {
    const userId = req.user._id;
    const code = String(req.body.voucher_code || '').trim().toLowerCase();
    const voucher = await Voucher.findOne({ code, deleted_at: null });
    if (!voucher) return res.status(400).json({ message: 'Invalid voucher code' });
    if (voucher.expiry_date && new Date(voucher.expiry_date) < new Date()) {
      return res.status(400).json({ message: 'Voucher has expired' });
    }
    if (await VoucherUsage.exists({ voucher_id: voucher._id, user_id: userId })) {
      return res.status(400).json({ message: 'Voucher already used' });
    }

    const excluded = new Set((req.body.excluded_business_ids || []).map(String));
    const cartItems = await Cart.find({ user_id: userId }).populate({ path: 'product_id' });
    const subtotals = {};
    for (const item of cartItems) {
      const shop = String(item.product_id?.business_id || '');
      if (!shop || excluded.has(shop)) continue;
      const options = resolveOptions(item.product_id, item.variant, item.extras);
      subtotals[shop] = (subtotals[shop] || 0) + unitPrice(item.product_id, options) * item.quantity;
    }
    if (!Object.keys(subtotals).length) return res.status(400).json({ message: 'Your cart is empty' });

    const { discount } = priceVoucher(voucher, userId, subtotals);
    const total = Object.values(subtotals).reduce((sum, n) => sum + n, 0);
    res.json({
      message: 'Voucher applied successfully.',
      discount,
      cart_total: total,
      final_price: total - discount,
      inactive_products: null,
    });
  } catch (error) { next(error); }
}

async function getVoucher(req, res, next) {
  try {
    const vouchers = await Voucher.find({ user_id: null }).populate('business_id', 'name').sort({ createdAt: -1 });
    successResponse(res, vouchers, 'Vouchers retrieved successfully');
  } catch (error) { next(error); }
}

async function deleteVoucher(req, res, next) {
  try {
    const voucher = await Voucher.findById(req.params.id);
    if (!voucher) return res.status(404).json({ message: 'Voucher not found' });
    await Voucher.findByIdAndDelete(req.params.id);
    res.json({ message: 'Voucher deleted successfully' });
  } catch (error) { next(error); }
}

async function verifyCode(req, res, next) {
  try {
    const voucher = await Voucher.findOne({ code: req.params.code.trim().toLowerCase(), deleted_at: null });
    const notMine = voucher?.user_id && (String(voucher.user_id) !== String(req.user._id) || voucher.is_used);
    if (!voucher || notMine) return res.status(404).json({ status: false, message: 'Invalid voucher code' });
    if (voucher.expiry_date && new Date(voucher.expiry_date) < new Date()) {
      return res.status(400).json({ status: false, message: 'Voucher has expired' });
    }
    if (await VoucherUsage.exists({ voucher_id: voucher._id, user_id: req.user._id })) {
      return res.status(400).json({ status: false, message: 'Voucher already used' });
    }
    res.json({ status: true, message: 'Voucher is valid', data: { voucher } });
  } catch (error) { next(error); }
}

module.exports = { store, myVouchers, applyVoucher, getVoucher, deleteVoucher, verifyCode };
