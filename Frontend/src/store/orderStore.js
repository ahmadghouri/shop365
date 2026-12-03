import { defineStore } from "pinia";
import { orderApi } from "@/api/modules/order.api";
import { queryClient } from "@/api/queries/query-client";
import { QUERY_KEYS } from "@/api/queries/query-keys";

export const useOrderStore = defineStore("order", {
  state: () => ({
    ordersList: [],
    businessId: "",
    adminOrders: [],
    page: 1,
    isLoaded: false,
  }),
  actions: {
    async getRestaurantOrders(page = 1) {
      try {
        const response = await orderApi.getRestaurantOrders({ page });
        const newOrders = response.data.data.orders.filter(
          (order) => !this.ordersList.some((existing) => existing.id === order.id)
        );
        this.ordersList = [...this.ordersList, ...newOrders];
        this.businessId = response.data.data.business_id;
        this.isLoaded = true;
      } catch (error) {
        console.error("Something went wrong", error);
      }
    },

    async addToOrderList() {
      this.page += 1;
      await this.getRestaurantOrders(this.page);
    },

    async updateStatus(id, status) {
      try {
        const response = await orderApi.updateStatus(id, { status });
        const updatedOrder = response.data.data;
        const orderIndex = this.ordersList.findIndex((o) => o.id === updatedOrder.id);
        if (orderIndex !== -1) this.ordersList[orderIndex] = updatedOrder;
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS });
      } catch (error) {
        console.error("Failed to update order status", error);
        throw error;
      }
    },

    async getAdminOrders(businessId) {
      try {
        const response = await orderApi.getBusinessOrders(businessId);
        this.adminOrders = response.data.data.orders;
      } catch (error) {
        throw error;
      }
    },

    /**
     * Live refresh of the shop's orders board (called by the realtime socket):
     * re-reads the newest page, updates orders already on screen and puts new
     * ones on top, flagged `newOrder` so the board can highlight them.
     */
    async syncRestaurantOrders() {
      if (!this.isLoaded) return; // board not open yet — it will load fresh anyway
      try {
        const response = await orderApi.getRestaurantOrders({ page: 1 });
        const fresh = response.data.data.orders || [];
        const byId = new Map(fresh.map((o) => [o.id, o]));
        const known = new Set(this.ordersList.map((o) => o.id));
        const added = fresh.filter((o) => !known.has(o.id)).map((o) => ({ ...o, newOrder: true }));
        this.ordersList = [
          ...added,
          ...this.ordersList.map((o) => (byId.has(o.id) ? { ...o, ...byId.get(o.id) } : o)),
        ];
      } catch (error) {
        console.error("Failed to sync orders", error);
      }
    },
  },
});
