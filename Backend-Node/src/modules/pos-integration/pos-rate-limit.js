const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { parseKey } = require('./pos-key');
const { sendPosError } = require('./pos.errors');

const WINDOW_MS = 60 * 1000;
const MAX_PER_KEY = 120;

/** 120 requests a minute per POS key (contract 5.1), per IP when the header is not a key. */
const posRateLimit = rateLimit({
  windowMs: WINDOW_MS,
  limit: MAX_PER_KEY,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const parsed = parseKey(req.get('X-Pos-Key'));
    return parsed ? `key:${parsed.prefix}` : `ip:${ipKeyGenerator(req.ip)}`;
  },
  handler: (req, res) => {
    const resetTime = req.rateLimit?.resetTime;
    const seconds = resetTime
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : WINDOW_MS / 1000;
    res.set('Retry-After', String(seconds));
    sendPosError(res, 429, 'RATE_LIMITED', 'Too many requests', { retry_after_seconds: seconds });
  },
});

module.exports = { posRateLimit };
