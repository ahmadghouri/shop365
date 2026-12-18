const Referral = require('./referral.model');
const service = require('./referral.service');
const { getPaginationParams } = require('../../utils/pagination');
const { successResponse } = require('../../utils/api-response');

async function me(req, res, next) {
  try {
    successResponse(res, await service.getMyReferrals(req.user), 'Referrals');
  } catch (error) { next(error); }
}

async function check(req, res, next) {
  try {
    successResponse(res, await service.checkCode(req.params.code), 'Referral code');
  } catch (error) { next(error); }
}

// ---- Admin ----
async function getSettings(req, res, next) {
  try {
    successResponse(res, await service.getSettings(), 'Referral settings');
  } catch (error) { next(error); }
}

async function updateSettings(req, res, next) {
  try {
    successResponse(res, await service.updateSettings(req.body), 'Referral settings updated');
  } catch (error) { next(error); }
}

async function adminList(req, res, next) {
  try {
    const { page, perPage, skip } = getPaginationParams(req.query);
    const filter = {};
    if (['pending', 'rewarded', 'capped'].includes(req.query.status)) filter.status = req.query.status;

    const [rows, total, byStatus] = await Promise.all([
      Referral.find(filter)
        .populate({ path: 'referrer_id', select: 'name phone_no' })
        .populate({ path: 'referred_user_id', select: 'name phone_no' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(perPage)
        .lean(),
      Referral.countDocuments(filter),
      Referral.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$reward_amount' } } },
      ]),
    ]);
    const person = (u) => (u ? { id: String(u._id), name: u.name || '', phone_no: u.phone_no } : null);
    const group = (status) => byStatus.find((s) => s._id === status);

    successResponse(res, {
      referrals: rows.map((r) => ({
        id: String(r._id),
        code: r.code,
        status: r.status,
        reward_amount: r.reward_amount,
        referrer: person(r.referrer_id),
        friend: person(r.referred_user_id),
        order_id: r.order_id ? String(r.order_id) : null,
        joined_at: r.createdAt,
        completed_at: r.completed_at,
      })),
      stats: {
        pending: group('pending')?.count || 0,
        rewarded: group('rewarded')?.count || 0,
        capped: group('capped')?.count || 0,
        total_rewards: group('rewarded')?.amount || 0,
      },
      total,
      current_page: page,
      per_page: perPage,
      last_page: Math.ceil(total / perPage),
    }, 'Referrals');
  } catch (error) { next(error); }
}

module.exports = { me, check, getSettings, updateSettings, adminList };
