const { verifyToken } = require('../utils/jwt');
const User = require('../modules/users/user.model');
const LoginSession = require('../modules/auth/login-session.model');

/**
 * For public routes that show more to some signed-in users (e.g. admins see
 * inactive shops). Sets req.user when a valid token is sent; never rejects.
 */
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
    const decoded = verifyToken(authHeader.split(' ')[1]);
    if (decoded.sid) {
      const session = await LoginSession.exists({
        _id: decoded.sid, user_id: decoded.id, revoked_at: null, logged_out_at: null,
      });
      if (!session) return next();
    }
    const user = await User.findById(decoded.id);
    if (user) req.user = user;
  } catch {
    // Bad or expired token: carry on as a guest.
  }
  next();
}

module.exports = { optionalAuth };
