const { rateLimit } = require('express-rate-limit');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const tooMany = (message) => (req, res) => res.status(429).json({ message });

/** Every /api call, per IP. Generous: it only stops floods, not normal app use. */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany('Too many requests. Please try again in a minute.'),
});

/** Failed sign-ins per IP (successful ones do not count). */
const loginLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany('Too many attempts. Please try again in 15 minutes.'),
});

/** Sign-ups and password resets per IP, successful or not. */
const accountLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany('Too many attempts. Please try again in 15 minutes.'),
});

module.exports = { apiLimiter, loginLimiter, accountLimiter };
