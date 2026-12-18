import http from "../http";
import { ENDPOINTS } from "../endpoints";

export const referralApi = {
  check: (code) => http.get(ENDPOINTS.REFERRAL_CHECK(code)),

  // Admin
  getAll: (params) => http.get(ENDPOINTS.ADMIN_REFERRALS, { params }),
  getSettings: () => http.get(ENDPOINTS.ADMIN_REFERRAL_SETTINGS),
  updateSettings: (data) => http.put(ENDPOINTS.ADMIN_REFERRAL_SETTINGS, data),
};
