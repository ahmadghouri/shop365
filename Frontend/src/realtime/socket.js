// Live updates from the Node backend (socket.io) — same channel the mobile apps use.
// The server puts every logged-in user in a `user:<id>` room and emits:
//   "notification"  — saved notifications (order placed / status changed / new order for a shop)
//   "order_updated" — silent "refresh your orders board" signal for shop staff
import { io } from "socket.io-client";
import { reactive } from "vue";
import { toast } from "vue3-toastify";
import { API_BASE_URL } from "@/config/api";
import { queryClient } from "@/api/queries/query-client";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useOrderStore } from "@/store/orderStore";

let socket = null;
let session = { token: null, role: null };

/**
 * Live rider position per order, from the "rider_location" event (sent to the
 * customer while their order is out for delivery). The tracking map watches it.
 * { [orderId]: { latitude, longitude, updated_at } }
 */
export const liveRiderPositions = reactive({});

const isStaff = () => session.role === "restaurant_admin";

function refreshOrders(orderId) {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS });
  if (orderId) queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ORDER(orderId) });
  if (isStaff()) useOrderStore().syncRestaurantOrders();
}

const sound = typeof Audio !== "undefined" ? new Audio("/notification.mp3") : null;

function alertNewOrder(n) {
  sound?.play().catch(() => {}); // browsers may block sound until the page was clicked once
  if (navigator?.vibrate) navigator.vibrate(600);
  toast.success(`${n.title} ${n.body}`, { autoClose: 8000 });

  window?.cordovaApp?.showPushNotification?.(n.title, n.body);
  if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
    new Notification(n.title, { body: n.body, icon: "/Appicon.png" });
  }
}

function onNotification(n) {
  if (!n || n.reference_type !== "order") return;
  refreshOrders(n.reference_id);
  if (n.type === "new_order") {
    if (isStaff()) alertNewOrder(n);
  } else if (n.type === "rider_silent") {
    // A rider on a delivery stopped sending location.
    if (isStaff()) toast.warning(`${n.title} — ${n.body}`, { autoClose: 12000 });
  } else if (!isStaff()) {
    toast.info(`${n.title} — ${n.body}`, { autoClose: 6000 });
  }
}

export function connectRealtime(token, role) {
  if (!token) return disconnectRealtime();
  if (socket && session.token === token) return; // already connected for this login
  disconnectRealtime();
  session = { token, role };

  socket = io(API_BASE_URL, {
    path: "/socket.io",
    auth: { token },
    transports: ["websocket", "polling"],
    reconnectionDelayMax: 10000,
  });
  socket.on("notification", onNotification);
  socket.on("order_updated", (e) => refreshOrders(e?.order_id));
  socket.on("rider_location", (e) => {
    if (!e?.order_id || typeof e.latitude !== "number" || typeof e.longitude !== "number") return;
    liveRiderPositions[e.order_id] = { latitude: e.latitude, longitude: e.longitude, updated_at: e.updated_at };
  });
  // After a dropped connection, catch up on anything missed while offline.
  socket.io.on("reconnect", () => refreshOrders());

  if (role === "restaurant_admin" && typeof Notification !== "undefined" && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

export function disconnectRealtime() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
  }
  socket = null;
  session = { token: null, role: null };
  for (const id of Object.keys(liveRiderPositions)) delete liveRiderPositions[id];
}
