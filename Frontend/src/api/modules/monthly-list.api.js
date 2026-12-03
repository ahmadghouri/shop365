import http from "../http";
import { API_BASE_URL } from "@/config/api";

const base = "/monthly-grocery-cards";
const card = (r) => r.data.data.card;

/** Customer grocery lists ("Monthly Packages"), same backend as the mobile List tab. */
export const monthlyListApi = {
  all: () => http.get(base).then((r) => r.data.data?.cards || []),
  get: (id) => http.get(`${base}/${id}`).then(card),
  summary: (id) => http.get(`${base}/${id}/summary`).then((r) => r.data.data),
  create: (data) => http.post(base, data).then(card),
  update: (id, data) => http.patch(`${base}/${id}`, data).then(card),
  remove: (id) => http.delete(`${base}/${id}`),
  setAddress: (id, addressId) => http.patch(`${base}/${id}/address`, { address_id: addressId }).then(card),
  addItem: (id, data) => http.post(`${base}/${id}/items`, data).then(card),
  updateItem: (id, itemId, data) => http.patch(`${base}/${id}/items/${itemId}`, data).then(card),
  removeItem: (id, itemId) => http.delete(`${base}/${id}/items/${itemId}`).then(card),
  // product search inside one category (used to find grocery products).
  // First 50 matches only — the picker is search-driven, not a full catalog.
  categoryProducts: (categoryId, search) =>
    http
      .get(`/categories/${categoryId}/products`, { params: { search: search || undefined, page: 1, per_page: 50 } })
      .then((r) => ({ products: r.data.data?.products || [], total: r.data.data?.pagination?.total ?? 0 })),
};

export const LIST_KEYS = {
  ALL: ["monthly-lists"],
  ONE: (id) => ["monthly-lists", id],
  SUMMARY: (id) => ["monthly-lists", id, "summary"],
};

/** Product picture URL (handles /uploads, /be/uploads and bare file names). */
export function listProductImage(p) {
  const raw = p?.image_url || p?.image || "";
  if (!raw) return "";
  if (/^https?:\/\//.test(raw)) return raw;
  let path = String(raw).replace(/^\/be\/uploads\//, "/uploads/").replace(/^\/uploads\/uploads\//, "/uploads/");
  if (!path.startsWith("/")) path = `/uploads/${path}`;
  return `${API_BASE_URL}${path}`;
}

/** Price of one list row (variant price wins, then discounted price). */
export const listItemPrice = (item) =>
  Number(item.variant?.price || item.product_id?.final_price || item.product_id?.price || 0);

export const listTotal = (card) =>
  (card?.items || []).reduce((s, i) => (i.product_id ? s + listItemPrice(i) * i.quantity : s), 0);

export const listQuantity = (card) => (card?.items || []).reduce((s, i) => s + (i.product_id ? i.quantity : 0), 0);
