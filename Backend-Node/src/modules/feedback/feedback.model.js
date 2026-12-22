const mongoose = require('mongoose');

const FEEDBACK_TYPES = ['complaint', 'suggestion', 'bug', 'praise', 'other'];
const FEEDBACK_STATUSES = ['open', 'in_progress', 'resolved'];

/** A message a customer sends from the app's "Help & Feedback" page. */
const feedbackSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: FEEDBACK_TYPES, required: true },
  /** How the customer rates the app, 1..5. Optional. */
  rating: { type: Number, min: 1, max: 5, default: null },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  /** The order the complaint is about, if the customer picked one. */
  order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  photos: { type: [String], default: [] },
  status: { type: String, enum: FEEDBACK_STATUSES, default: 'open' },
  admin_reply: { type: String, trim: true, default: '' },
  replied_at: { type: Date, default: null },
}, { timestamps: true });

feedbackSchema.index({ user_id: 1, createdAt: -1 });
feedbackSchema.index({ status: 1, createdAt: -1 });
feedbackSchema.set('toJSON', {
  transform: (doc, ret) => { delete ret.__v; return ret; },
});

module.exports = mongoose.model('Feedback', feedbackSchema);
module.exports.FEEDBACK_TYPES = FEEDBACK_TYPES;
module.exports.FEEDBACK_STATUSES = FEEDBACK_STATUSES;
