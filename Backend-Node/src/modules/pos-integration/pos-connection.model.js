const mongoose = require('mongoose');

/**
 * A provider's link to its Grocery POS (POS repo docs/SHOP365-AGENT-GUIDE.md, 6.2).
 * Two separate switches:
 *   - `allowed`: the super admin lets this provider use a POS (on/off).
 *   - the key: the provider makes, renews or removes it in its own dashboard.
 * The POS works only with a key AND `allowed`. Switching `allowed` off keeps the key, so
 * switching it on again needs no new key.
 * Kept out of Business on purpose: Business documents are returned raw by public endpoints
 * and $lookups, which would leak the key hash.
 */
const posConnectionSchema = new mongoose.Schema(
  {
    business_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
    },
    allowed: { type: Boolean, default: false },
    allowed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Start of the current allowed period (the last time the admin switched it on).
    allowed_at: { type: Date, default: null },
    disallowed_at: { type: Date, default: null },
    // Clear part of the key, used to find the record. Unset (not null) when there is no key,
    // so the sparse unique index ignores it.
    key_prefix: { type: String, unique: true, sparse: true },
    // sha256 hex of the full key. The key itself is never stored.
    key_hash: { type: String, select: false },
    key_created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    key_created_at: { type: Date, default: null },
    disconnected_at: { type: Date, default: null },
    last_seen_at: { type: Date, default: null },
  },
  { timestamps: true }
);

posConnectionSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    delete ret.key_hash;
    return ret;
  },
});

module.exports = mongoose.model('PosConnection', posConnectionSchema);
