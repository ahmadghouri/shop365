const mongoose = require('mongoose');
const Feedback = require('./feedback.model');
const Order = require('../orders/order.model');
const { successResponse, errorResponse } = require('../../utils/api-response');
const { getPaginationParams } = require('../../utils/pagination');
const { notifyUser } = require('../../services/socket.service');

/** Most messages one customer can send in 24 hours (stops spam). */
const DAILY_LIMIT = 10;

const TYPE_LABELS = {
  complaint: 'complaint',
  suggestion: 'suggestion',
  bug: 'problem report',
  praise: 'feedback',
  other: 'message',
};

const shortId = (id) => (id ? String(id).slice(-6).toUpperCase() : null);

function toClient(f) {
  return {
    id: String(f._id),
    type: f.type,
    rating: f.rating ?? null,
    message: f.message,
    order_id: f.order_id ? String(f.order_id._id || f.order_id) : null,
    order_ref: shortId(f.order_id?._id || f.order_id),
    photos: f.photos || [],
    status: f.status,
    admin_reply: f.admin_reply || '',
    replied_at: f.replied_at,
    createdAt: f.createdAt,
  };
}

/** POST /feedback: a signed-in customer sends a complaint, idea, bug or review. */
async function store(req, res, next) {
  try {
    const userId = req.user._id;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await Feedback.countDocuments({ user_id: userId, createdAt: { $gte: since } });
    if (recent >= DAILY_LIMIT) {
      return errorResponse(res, 'You have sent a lot of messages today. Please try again tomorrow.', 429);
    }

    const { type, rating, message, order_id: orderId, photos } = req.body;
    if (orderId) {
      const owns = await Order.exists({ _id: orderId, user_id: userId });
      if (!owns) return errorResponse(res, 'Order not found', 404);
    }

    const feedback = await Feedback.create({
      user_id: userId,
      type,
      rating: rating ?? null,
      message,
      order_id: orderId || null,
      photos: photos || [],
    });
    successResponse(res, toClient(feedback), 'Thanks! We received your message.', 201);
  } catch (error) { next(error); }
}

/** GET /feedback/mine: the customer's own messages with the team's replies. */
async function mine(req, res, next) {
  try {
    const rows = await Feedback.find({ user_id: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    successResponse(res, rows.map(toClient), 'Your feedback');
  } catch (error) { next(error); }
}

/** GET /admin/feedback?status=&type=&page=: list for the admin panel. */
async function adminList(req, res, next) {
  try {
    const { page, perPage, skip } = getPaginationParams(req.query);
    const filter = {};
    if (Feedback.FEEDBACK_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (Feedback.FEEDBACK_TYPES.includes(req.query.type)) filter.type = req.query.type;

    const [rows, total, byStatus, ratingAgg] = await Promise.all([
      Feedback.find(filter)
        .populate({ path: 'user_id', select: 'name phone_no email' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(perPage)
        .lean(),
      Feedback.countDocuments(filter),
      Feedback.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Feedback.aggregate([
        { $match: { rating: { $gte: 1 } } },
        { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
    ]);

    const counts = Object.fromEntries(Feedback.FEEDBACK_STATUSES.map((s) => [s, 0]));
    byStatus.forEach((s) => { counts[s._id] = s.count; });

    successResponse(res, {
      items: rows.map((r) => ({
        ...toClient(r),
        user: r.user_id
          ? { id: String(r.user_id._id), name: r.user_id.name || '', phone_no: r.user_id.phone_no || '', email: r.user_id.email || '' }
          : null,
      })),
      total,
      page,
      per_page: perPage,
      last_page: Math.max(1, Math.ceil(total / perPage)),
      counts,
      rating: {
        average: ratingAgg[0] ? Math.round(ratingAgg[0].average * 10) / 10 : 0,
        count: ratingAgg[0]?.count || 0,
      },
    }, 'Feedback');
  } catch (error) { next(error); }
}

/** PUT /admin/feedback/:id: change status and/or reply. A new reply notifies the customer. */
async function adminUpdate(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return errorResponse(res, 'Feedback not found', 404);
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) return errorResponse(res, 'Feedback not found', 404);

    const { status, admin_reply: reply } = req.body;
    const replyChanged = reply !== undefined && reply !== feedback.admin_reply;
    const statusChanged = status !== undefined && status !== feedback.status;

    if (status !== undefined) feedback.status = status;
    if (reply !== undefined) {
      feedback.admin_reply = reply;
      feedback.replied_at = reply ? new Date() : null;
    }
    await feedback.save();

    const label = TYPE_LABELS[feedback.type] || 'message';
    if (replyChanged && reply) {
      notifyUser(feedback.user_id, {
        type: 'feedback',
        title: 'Shop365 team replied 💬',
        body: reply.length > 120 ? `${reply.slice(0, 117)}...` : reply,
        reference_id: feedback._id,
        reference_type: 'feedback',
      });
    } else if (statusChanged && feedback.status === 'resolved') {
      notifyUser(feedback.user_id, {
        type: 'feedback',
        title: 'Your issue is resolved ✅',
        body: `We marked your ${label} as resolved. Thanks for helping us improve.`,
        reference_id: feedback._id,
        reference_type: 'feedback',
      });
    }

    successResponse(res, toClient(feedback), 'Feedback updated');
  } catch (error) { next(error); }
}

module.exports = { store, mine, adminList, adminUpdate };
