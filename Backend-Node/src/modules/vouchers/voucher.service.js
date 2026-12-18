const Voucher = require('./voucher.model');
const VoucherUsage = require('./voucher-usage.model');

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 });

/**
 * Which shop's order gets the discount, and how much. Used by the cart preview
 * and when the order is placed, so both always agree.
 *  - Shop voucher: that shop's order, if it reaches the minimum by itself.
 *  - Personal voucher (referral reward): the cart's largest shop order.
 * @param subtotals { [businessId]: products total }
 * @returns {{ shop: string, discount: number }}
 */
function priceVoucher(voucher, userId, subtotals) {
  let shop;
  if (voucher.user_id) {
    if (String(voucher.user_id) !== String(userId)) throw badRequest('Invalid voucher code');
    if (voucher.is_used) throw badRequest('Voucher already used');
    [shop] = Object.entries(subtotals).sort((a, b) => b[1] - a[1])[0] || [];
  } else {
    shop = String(voucher.business_id);
  }
  if (!shop || !(shop in subtotals)) {
    throw badRequest('This voucher is for a different shop');
  }
  const min = voucher.min_purchase_amount || 0;
  if (subtotals[shop] < min) {
    throw badRequest(
      voucher.user_id
        ? `This voucher needs an order of at least Rs ${min} from one shop`
        : `This voucher needs an order of at least Rs ${min} from its shop`
    );
  }
  return { shop, discount: Math.min(voucher.discount_amount, subtotals[shop]) };
}

/** Take the voucher for an order. Two checkouts at once → only one gets it. */
async function claimPersonalVoucher(voucher) {
  const claimed = await Voucher.findOneAndUpdate(
    { _id: voucher._id, is_used: false },
    { $set: { is_used: true } }
  );
  if (!claimed) throw badRequest('Voucher already used');
  await VoucherUsage.create({ voucher_id: voucher._id, user_id: voucher.user_id });
}

/** Give a personal voucher back (its order failed or was cancelled). */
async function releasePersonalVoucher(voucherId) {
  const released = await Voucher.findOneAndUpdate(
    { _id: voucherId, user_id: { $ne: null }, is_used: true },
    { $set: { is_used: false } }
  );
  if (released) await VoucherUsage.deleteMany({ voucher_id: voucherId });
}

module.exports = { priceVoucher, claimPersonalVoucher, releasePersonalVoucher };
