const mongoose = require('mongoose');

/**
 * Remembers the answer to each `PUT /api/pos/v1/stock` for 24 hours, so a POS that retries
 * with the same `sync_id` gets the same answer and nothing is applied twice.
 */
const posSyncLogSchema = new mongoose.Schema(
  {
    business_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true },
    sync_id: { type: String, required: true },
    response: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

posSyncLogSchema.index({ business_id: 1, sync_id: 1 }, { unique: true });
posSyncLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

module.exports = mongoose.model('PosSyncLog', posSyncLogSchema);
