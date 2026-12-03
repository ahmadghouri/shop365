import http from "../http";

/** Customer "My account" endpoints used by the profile pages. */
export const accountApi = {
  // Addresses
  addresses: () => http.get("/addresses").then((r) => r.data.data || []),
  createAddress: (data) => http.post("/addresses", data).then((r) => r.data.data),
  updateAddress: (id, data) => http.put(`/addresses/${id}`, data).then((r) => r.data.data),
  activateAddress: (id) => http.put(`/addresses/${id}/activate`).then((r) => r.data),
  deleteAddress: (id) => http.delete(`/addresses/${id}`).then((r) => r.data),

  // Reviews the customer wrote (vendors + riders)
  myReviews: () => http.get("/my-reviews").then((r) => r.data.data || []),

  // Notifications inbox
  notifications: (page = 1, limit = 20) =>
    http.get("/notification", { params: { page, limit } }).then((r) => r.data),
  markNotificationRead: (id) => http.put(`/notification/${id}/read`),
  markAllNotificationsRead: () => http.put("/notification/read-all"),

  // Login sessions (devices)
  sessions: () => http.get("/login-sessions").then((r) => r.data),
  logoutSession: (id) => http.post(`/logout-session/${id}`),
  logoutAllSessions: () => http.post("/logout-all-sessions"),
};
