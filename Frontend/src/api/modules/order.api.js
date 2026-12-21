import http from "../http";
import { ENDPOINTS } from "../endpoints";

export const orderApi = {
  place: (data) => http.post(ENDPOINTS.ORDER, data),
  getAll: () => http.get(ENDPOINTS.ORDER),
  getById: (id) => http.get(ENDPOINTS.ORDERS(id)),
  updateStatus: (id, data) => http.put(ENDPOINTS.ORDER_STATUS(id), data),
  reorder: (orderId) => http.post(ENDPOINTS.REORDER(orderId)),
  deleteAll: () => http.delete(ENDPOINTS.DELETE_ALL_ORDERS),

  // Restaurant admin
  getRestaurantOrders: (params) => http.get(ENDPOINTS.RESTAURANT_ORDERS, { params }),
  assignRider: (id, rider_id) => http.put(ENDPOINTS.ORDER_ASSIGN_RIDER(id), { rider_id }),
  sendToPlatform: (id) => http.put(ENDPOINTS.ORDER_SEND_TO_PLATFORM(id)),
  selfDeliver: (id) => http.put(ENDPOINTS.ORDER_SELF_DELIVER(id)),

  // Super admin
  getBusinessOrders: (id, params) => http.get(ENDPOINTS.ADMIN_BUSINESS_ORDERS(id), { params }),
  getGroceryUsers: () => http.get(ENDPOINTS.ADMIN_GROCERY_USERS),
};
