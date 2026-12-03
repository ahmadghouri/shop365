const { Server } = require("socket.io");
const { JWT_SECRET, CORS_ORIGINS, NODE_ENV } = require("../config/env");
const logger = require("../config/logger");
const { verifyToken } = require("../utils/jwt");
const Notification = require("../modules/notifications/notification.model");
const User = require("../modules/users/user.model");
const Rider = require("../modules/riders/rider.model");
const { sendExpoPush, sendExpoPushBulk } = require("./expo-push.service");

const PLATFORM_RIDERS_ROOM = "riders:platform";

/** @type {Server} */
let io;

function isOriginAllowed(origin) {
  if (CORS_ORIGINS === "*") return true;
  const allowed = CORS_ORIGINS.split(",").map((s) => s.trim());
  if (!origin) return allowed.includes("null") || allowed.length === 0;
  return allowed.some((o) => {
    if (o === "*") return true;
    try {
      const u = new URL(o);
      return u.origin === origin || new URL(origin).origin === u.origin;
    } catch {
      return o === origin;
    }
  });
}

/**
 * Initialise Socket.io on the HTTP server.
 * Call once from server.js after creating the http.Server.
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (NODE_ENV === "development" || isOriginAllowed(origin)) {
          callback(null, origin || true);
        } else {
          logger.warn(`Socket.io CORS blocked origin: ${origin}`);
          callback(null, "*");
        }
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    },
    path: "/socket.io",
    allowEIO3: true,
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  // Auth middleware — expect token in handshake.auth.token OR query.token
  io.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!rawToken) {
        logger.warn("Socket rejected: missing auth token");
        return next(new Error("Authentication error"));
      }
      // Strip accidental "Bearer " prefix if present (sometimes stored with prefix)
      const token = String(rawToken).startsWith("Bearer ")
        ? String(rawToken).slice(7).trim()
        : String(rawToken).trim();

      let payload;
      try {
        payload = verifyToken(token);
      } catch (err) {
        logger.warn(`Socket rejected: invalid token (${err.message})`);
        return next(new Error("Invalid token"));
      }
      // Rider app tokens carry `rid` (riders live in their own collection).
      if (payload.rid) {
        const rider = await Rider.findById(payload.rid)
          .select("_id status deleted_at business_id")
          .lean();
        if (!rider || rider.status !== "active" || rider.deleted_at) {
          logger.warn(`Socket rejected: rider ${payload.rid} not active`);
          return next(new Error("Rider not active"));
        }
        socket.riderId = String(rider._id);
        socket.riderIsPlatform = !rider.business_id;
        return next();
      }

      const rawUid = payload.id || payload._id || payload.sub;
      if (!rawUid) {
        logger.warn("Socket rejected: no id in JWT payload");
        return next(new Error("Invalid token"));
      }
      const uid = String(rawUid);
      // Confirm user actually exists in DB (matches express auth middleware behaviour)
      try {
        const user = await User.findById(uid).select("_id").lean();
        if (!user) {
          logger.warn(`Socket rejected: user ${uid} not found in DB`);
          return next(new Error("User not found"));
        }
      } catch (dbErr) {
        logger.error(`Socket auth DB error for user ${uid}: ${dbErr.message}`);
        return next(new Error("Authentication error"));
      }
      socket.userId = uid;
      next();
    } catch (fatal) {
      logger.error(
        `Socket auth middleware crashed: ${fatal.message}`,
        fatal.stack,
      );
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    if (socket.riderId) {
      // Rider app: own room, plus the shared pool room for platform riders.
      socket.join(`rider:${socket.riderId}`);
      if (socket.riderIsPlatform) socket.join(PLATFORM_RIDERS_ROOM);
      logger.info(`Socket connected: rider ${socket.riderId} [id=${socket.id}]`);
      return;
    }
    try {
      socket.join(`user:${socket.userId}`);
      logger.info(
        `Socket connected: user ${socket.userId} [id=${socket.id}, transport=${socket.conn.transport.name}]`,
      );
    } catch (err) {
      logger.error(`Socket on-connection error: ${err.message}`);
    }

    socket.on("disconnect", (reason) => {
      try {
        logger.info(
          `Socket disconnected: user ${socket.userId} [reason=${reason}]`,
        );
      } catch (_) {
        /* ignore */
      }
    });
  });

  logger.info("Socket.io initialised");
  return io;
}

/**
 * Emit a notification to a specific user, and persist it so it survives a
 * refresh. The live socket emit uses the saved _id so the client can dedupe.
 * @param {string} userId
 * @param {{ title: string, body: string, type: string, reference_id?: string|ObjectId, reference_type?: string, metadata?: any }} payload
 */
function notifyUser(userId, payload) {
  Notification.create({
    user_id: userId,
    type: payload.type || "general",
    title: payload.title || "",
    body: payload.body || "",
    reference_id: payload.reference_id || undefined,
    reference_type: payload.reference_type || "",
    metadata: payload.metadata || undefined,
  })
    .then((notif) => {
      User.findById(userId)
        .then((user) => sendExpoPush(user, payload))
        .catch((err) => {
          logger.warn(
            { userId, error: err.message },
            "Could not load user for Expo push",
          );
        });
      if (!io) return;
      io.to(`user:${String(userId)}`).emit("notification", {
        id: String(notif._id),
        type: notif.type,
        title: notif.title,
        body: notif.body,
        time: "Just now",
        read: false,
        reference_id: notif.reference_id
          ? String(notif.reference_id)
          : undefined,
        reference_type: notif.reference_type || undefined,
        metadata: notif.metadata || undefined,
      });
    })
    .catch((err) => {
      logger.error("Failed to save notification: %s", err.message);
    });
}

/**
 * Broadcast a notification to every customer (end user):
 *  - persist one Notification per user (so it shows on their notifications page),
 *  - emit a live socket event to anyone currently connected,
 *  - send a bulk Expo push to those with a registered device token.
 * Runs in the background; failures are logged, never thrown.
 * @param {{ title: string, body: string, type?: string, reference_id?: any, reference_type?: string, metadata?: any }} payload
 */
async function notifyCustomers(payload) {
  try {
    // Notify everyone — customers, admins, and business/restaurant admins.
    const users = await User.find({ deleted_at: null })
      .select("_id expo_push_token")
      .lean();

    logger.info(`notifyCustomers: found ${users.length} users to notify`);
    if (!users.length) return;

    const docs = users.map((u) => ({
      user_id: u._id,
      type: payload.type || "general",
      title: payload.title || "",
      body: payload.body || "",
      // reference_id is an ObjectId in the schema; only set it when we actually
      // have one, otherwise leave it out to avoid a cast error.
      ...(payload.reference_id ? { reference_id: payload.reference_id } : {}),
      reference_type: payload.reference_type || "",
      metadata: payload.metadata || undefined,
    }));

    // Persist all notifications in one round-trip. Let Mongoose set timestamps.
    const created = await Notification.insertMany(docs, { ordered: false });
    logger.info(`notifyCustomers: saved ${created.length} notifications`);

    // Live socket emit to connected users (match single-user emit shape).
    if (io) {
      created.forEach((notif) => {
        io.to(`user:${String(notif.user_id)}`).emit("notification", {
          id: String(notif._id),
          type: notif.type,
          title: notif.title,
          body: notif.body,
          time: "Just now",
          read: false,
          reference_id: notif.reference_id ? String(notif.reference_id) : undefined,
          reference_type: notif.reference_type || undefined,
          metadata: notif.metadata || undefined,
        });
      });
    }

    // Bulk push to devices that have a token.
    const tokens = users.map((u) => u.expo_push_token).filter(Boolean);
    logger.info(`notifyCustomers: sending push to ${tokens.length} devices`);
    await sendExpoPushBulk(tokens, payload);
  } catch (err) {
    logger.error(`notifyCustomers failed: ${err.message}`, err.stack);
  }
}

/**
 * Emit a live event to a specific user's socket room. Used for real-time
 * updates (e.g. rider location) that should not be persisted as notifications.
 * @param {string} userId
 * @param {string} event
 * @param {any} payload
 */
function emitToUser(userId, event, payload) {
  if (!io) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

/** Ids of the restaurant-admin accounts that run the given shop(s). */
async function businessStaffIds(businessIds) {
  const ids = [].concat(businessIds).filter(Boolean).map(String);
  if (!ids.length) return [];
  const staff = await User.find({
    deleted_at: null,
    role: "restaurant_admin",
    business_id: { $in: ids },
  })
    .select("_id")
    .lean();
  return staff.map((u) => String(u._id));
}

/**
 * Notify everyone who manages a shop (saved notification + live socket + push),
 * e.g. when a new order comes in. Runs in the background; never throws.
 */
function notifyBusinessStaff(businessIds, payload) {
  businessStaffIds(businessIds)
    .then((ids) => ids.forEach((id) => notifyUser(id, payload)))
    .catch((err) => logger.error(`notifyBusinessStaff failed: ${err.message}`));
}

/**
 * Silent live event to a shop's staff (no saved notification), e.g. so their
 * orders board refreshes when a rider changes an order's status.
 */
function emitToBusinessStaff(businessIds, event, payload) {
  if (!io) return;
  businessStaffIds(businessIds)
    .then((ids) => ids.forEach((id) => emitToUser(id, event, payload)))
    .catch((err) => logger.error(`emitToBusinessStaff failed: ${err.message}`));
}

/* ---------------- Rider app ---------------- */
// Events the rider app listens for:
//   rider_orders_changed — silent: reload the order list
//   rider_alert          — something new for this rider (sound + banner)

/** Silent "reload your orders" to one rider. */
function refreshRider(riderId) {
  if (!io || !riderId) return;
  io.to(`rider:${String(riderId)}`).emit("rider_orders_changed", {});
}

/** Silent "the open pool changed" to every connected platform rider. */
function refreshPlatformPool() {
  if (!io) return;
  io.to(PLATFORM_RIDERS_ROOM).emit("rider_orders_changed", {});
}

/** Alert one rider (live socket + push if the app is in the background). */
function alertRider(riderId, payload) {
  if (!riderId) return;
  if (io) io.to(`rider:${String(riderId)}`).emit("rider_alert", payload);
  Rider.findById(riderId)
    .select("expo_push_token")
    .lean()
    .then((r) => sendExpoPush(r, { ...payload, type: "rider_alert" }))
    .catch((err) => logger.warn(`alertRider push failed: ${err.message}`));
}

/** A new order is waiting in the pool: alert online platform riders. */
function alertPlatformRiders(payload) {
  if (io) io.to(PLATFORM_RIDERS_ROOM).emit("rider_alert", payload);
  Rider.find({
    business_id: null,
    status: "active",
    deleted_at: null,
    is_online: { $ne: false },
    expo_push_token: { $ne: null },
  })
    .select("expo_push_token")
    .lean()
    .then((rs) => sendExpoPushBulk(rs.map((r) => r.expo_push_token), { ...payload, type: "rider_alert" }))
    .catch((err) => logger.warn(`alertPlatformRiders failed: ${err.message}`));
}

module.exports = {
  initSocket,
  notifyUser,
  notifyCustomers,
  emitToUser,
  notifyBusinessStaff,
  emitToBusinessStaff,
  refreshRider,
  refreshPlatformPool,
  alertRider,
  alertPlatformRiders,
};
