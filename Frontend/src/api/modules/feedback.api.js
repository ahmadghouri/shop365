import http from "../http";
import { ENDPOINTS } from "../endpoints";

/** Complaints, ideas and problem reports sent from the customer app. */
export const feedbackApi = {
  getAll: (params) => http.get(ENDPOINTS.ADMIN_FEEDBACK, { params }),
  update: (id, data) => http.put(ENDPOINTS.ADMIN_FEEDBACK_ITEM(id), data),
};
