const crypto = require('crypto');

// Key format (contract 5.1): s365pos_<prefix: 8 base62>_<secret: 32+ base62>.
const KEY_PATTERN = /^s365pos_([0-9A-Za-z]{8})_([0-9A-Za-z]{32,200})$/;
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const PREFIX_LENGTH = 8;
const SECRET_LENGTH = 40;

/** `length` base62 characters from a secure random source, without modulo bias. */
function randomBase62(length) {
  let result = '';
  while (result.length < length) {
    for (const byte of crypto.randomBytes(length)) {
      // 248 = 4 * 62: bytes above it would make some characters more likely.
      if (byte < 248 && result.length < length) {
        result += BASE62[byte % 62];
      }
    }
  }
  return result;
}

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

/** A new key. Show `key` once; store only `prefix` and `hash`. */
function generateKey() {
  const prefix = randomBase62(PREFIX_LENGTH);
  const key = `s365pos_${prefix}_${randomBase62(SECRET_LENGTH)}`;
  return { key, prefix, hash: hashKey(key) };
}

/** `{ key, prefix }` from the X-Pos-Key header value, or null when it is not a key. */
function parseKey(header) {
  if (typeof header !== 'string') return null;
  const match = KEY_PATTERN.exec(header.trim());
  return match ? { key: match[0], prefix: match[1] } : null;
}

/** Constant-time comparison of a key with a stored sha256 hex hash. */
function keyMatchesHash(key, storedHash) {
  if (typeof storedHash !== 'string' || storedHash.length !== 64) return false;
  return crypto.timingSafeEqual(Buffer.from(hashKey(key), 'hex'), Buffer.from(storedHash, 'hex'));
}

module.exports = { generateKey, hashKey, parseKey, keyMatchesHash };
