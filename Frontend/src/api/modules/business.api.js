import http from "../http";
import { ENDPOINTS } from "../endpoints";
import { API_BASE_URL } from "@/config/api";

/** Shop logo/cover: full URL, or a file under /uploads on the API server. */
export const shopImage = (business) => {
  const img = business?.image_url || business?.image;
  if (!img) return "";
  if (/^https?:\/\//.test(img)) return img;
  const path = String(img).startsWith("/") ? img : `/uploads/${img}`;
  return `${API_BASE_URL}${path}`;
};

export const businessApi = {
  getAll: () => http.get(ENDPOINTS.BUSINESSES),
  getById: (id, params) => http.get(ENDPOINTS.BUSINESS(id), { params }),
  /** One page of a shop's products: { page, per_page, type, search } → { types, products, pagination } */
  getCatalog: (id, params) => http.get(`${ENDPOINTS.BUSINESS(id)}/catalog`, { params }),
  create: (data) => http.post(ENDPOINTS.BUSINESSES, data),
  createProvider: async (data) => {
    const { phone_no, email, password, ...businessData } = data;
    const businessResponse = await http.post(ENDPOINTS.BUSINESSES, businessData);
    const business = businessResponse.data.data;
    const businessId = business.id || business._id;

    try {
      await http.post(ENDPOINTS.ADMIN_CREATE_ADMIN, {
        name: business.name,
        phone_no,
        email,
        password,
        business: business.name,
        business_id: businessId,
      });
      return businessResponse;
    } catch (error) {
      if (businessId) {
        await http.delete(ENDPOINTS.BUSINESS(businessId)).catch(() => {});
      }
      throw error;
    }
  },
  update: (id, data) => http.put(ENDPOINTS.BUSINESS(id), data),
  delete: (id) => http.delete(ENDPOINTS.BUSINESS(id)),
  getSubBusinesses: (id) => http.get(ENDPOINTS.SUB_BUSINESSES(id)),
  getStats: (params) => http.get(ENDPOINTS.ADMIN_BUSINESS_STATS, { params }),
  getOwn: () => http.get(ENDPOINTS.RESTAURANT_BUSINESS),
  updateOwn: (data) => http.put(ENDPOINTS.RESTAURANT_BUSINESS, data),
};
