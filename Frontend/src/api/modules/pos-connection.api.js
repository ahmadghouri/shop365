import http from '../http';
import { ENDPOINTS } from '../endpoints';

/** Grocery POS connection. Connect and new key answer with the key once. */
export const posConnectionApi = {
  /** Super admin: a provider's POS switch and status. */
  get: (businessId) => http.get(ENDPOINTS.ADMIN_PROVIDER_POS(businessId)),
  setAllowed: (businessId, allowed) =>
    http.put(ENDPOINTS.ADMIN_PROVIDER_POS(businessId), { allowed }),
  /** Provider: its own shop's POS connection. */
  own: () => http.get(ENDPOINTS.RESTAURANT_POS_CONNECTION),
  connect: () => http.post(`${ENDPOINTS.RESTAURANT_POS_CONNECTION}/connect`),
  newKey: () => http.post(`${ENDPOINTS.RESTAURANT_POS_CONNECTION}/new-key`),
  disconnect: () => http.post(`${ENDPOINTS.RESTAURANT_POS_CONNECTION}/disconnect`),
};
