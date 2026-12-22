const PosConnection = require('./pos-connection.model');
const Business = require('../businesses/business.model');
const { BusinessStatus } = require('../../common/enums');
const { parseKey, keyMatchesHash } = require('./pos-key');
const { sendPosError } = require('./pos.errors');

const SEEN_EVERY_MS = 60 * 1000;

const keyInvalid = (res) => sendPosError(res, 401, 'POS_KEY_INVALID', 'Invalid POS key');

/** Notes the call time, at most once a minute (a conditional update, not a write per call). */
function markSeen(connectionId) {
  const now = new Date();
  return PosConnection.updateOne(
    {
      _id: connectionId,
      $or: [{ last_seen_at: null }, { last_seen_at: { $lt: new Date(now - SEEN_EVERY_MS) } }],
    },
    { $set: { last_seen_at: now } }
  );
}

/**
 * Authenticates a POS by its X-Pos-Key header (contract 5.1). Order of checks:
 *   key valid (401; a removed or renewed key no longer exists)
 *   → admin switched POS off for this provider (403 POS_CONNECTION_PAUSED)
 *   → business inactive (403).
 * Sets `req.posConnection` and `req.posBusiness`.
 */
async function posKeyAuth(req, res, next) {
  try {
    const parsed = parseKey(req.get('X-Pos-Key'));
    if (!parsed) return keyInvalid(res);

    const connection = await PosConnection.findOne({ key_prefix: parsed.prefix })
      .select('+key_hash')
      .lean();
    if (!connection || !keyMatchesHash(parsed.key, connection.key_hash)) {
      return keyInvalid(res);
    }
    if (!connection.allowed) {
      return sendPosError(res, 403, 'POS_CONNECTION_PAUSED', 'POS is switched off for this shop');
    }

    const business = await Business.findById(connection.business_id).lean();
    if (!business) return keyInvalid(res);
    if (business.status === BusinessStatus.INACTIVE) {
      return sendPosError(res, 403, 'BUSINESS_INACTIVE', 'The business is inactive');
    }

    delete connection.key_hash;
    req.posConnection = connection;
    req.posBusiness = business;
    await markSeen(connection._id);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { posKeyAuth };
