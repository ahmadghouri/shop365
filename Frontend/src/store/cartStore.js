import { defineStore } from "pinia";
import { cartApi } from "@/api/modules/cart.api";
import { orderApi } from "@/api/modules/order.api";
import { queryClient } from "@/api/queries/query-client";
import { QUERY_KEYS } from "@/api/queries/query-keys";

// Guest mode simply means "no auth token" - never a stored flag that can go stale.
const isGuest = () => !localStorage.getItem("token");
const isGuestRow = (row) => String(row?.id || "").startsWith("guest_");
// Same product with a different size / extras is a separate cart line (matches the backend).
const lineKey = (i) => [i.product_id, i.variant?.id || "", (i.extras || []).map((e) => e.id).sort().join(",")].join("|");
// What the server cart accepts; `product` is only kept locally to render guest rows.
const toServer = ({ product_id, quantity, variant, extras }) => ({ product_id, quantity, variant, extras: extras || [] });

export const useCartStore = defineStore("cart", {
  state: () => ({
    cartItems: [],
    cartCount: 0,
  }),
  persist: true,
  actions: {
    async addItem(cartItem) {
      if (isGuest()) {
        const existing = this.cartItems.find((i) => lineKey(i) === lineKey(cartItem));
        if (existing) {
          existing.quantity += cartItem.quantity;
        } else {
          this.cartItems.push({
            id: `guest_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            ...toServer(cartItem),
            product: cartItem.product,
          });
        }
        this.cartCount += cartItem.quantity;
        return;
      }

      try {
        await cartApi.add(toServer(cartItem));
        await this.fetchCartCount();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART });
      } catch (error) {
        console.error("Failed to add item:", error);
        throw error;
      }
    },

    async getCartItems() {
      if (isGuest()) return;
      try {
        const data = await queryClient.fetchQuery({
          queryKey: QUERY_KEYS.CART,
          queryFn: () => cartApi.getAll().then((r) => r.data.data?.cartItems || r.data.data || []),
        });
        this.cartItems = data;
        return data;
      } catch (error) {
        console.error("Failed to get cart items:", error);
      }
    },

    async removeItem(id) {
      if (isGuest()) {
        this.cartItems = this.cartItems.filter((i) => i.id !== id);
        this.cartCount = this.cartItems.reduce((s, i) => s + i.quantity, 0);
        return;
      }
      try {
        await cartApi.remove(id);
        await this.getCartItems();
        await this.fetchCartCount();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART });
      } catch (error) {
        console.error("Failed to remove item:", error);
      }
    },

    async updateItemQuantity(id, quantity) {
      if (isGuest()) {
        const item = this.cartItems.find((i) => i.id === id);
        if (item) item.quantity = quantity;
        this.cartCount = this.cartItems.reduce((s, i) => s + i.quantity, 0);
        return;
      }
      try {
        await cartApi.updateQuantity(id, { quantity });
        await this.getCartItems();
        await this.fetchCartCount();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART });
      } catch (error) {
        console.error("Failed to update quantity:", error);
      }
    },

    async fetchCartCount() {
      if (isGuest()) {
        this.cartCount = this.cartItems.reduce((s, i) => s + i.quantity, 0);
        return;
      }
      try {
        const data = await queryClient.fetchQuery({
          queryKey: QUERY_KEYS.CART_ITEM_COUNT,
          queryFn: () => cartApi.getItemCount().then((r) => r.data.data?.count || r.data.item_count || 0),
          staleTime: 0,
        });
        this.cartCount = data;
      } catch (error) {
        console.error("Failed to fetch cart count:", error);
      }
    },

    async reorder(orderId) {
      try {
        const response = await orderApi.reorder(orderId);
        await this.fetchCartCount();
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART });
        return response.data;
      } catch (error) {
        console.error("Failed to reorder:", error);
        throw error;
      }
    },

    async migrateGuestCart() {
      // Called right after login: push items added while logged out to the server cart.
      for (const item of this.cartItems.filter(isGuestRow)) {
        try {
          await cartApi.add(toServer(item));
        } catch (error) {
          console.error("Failed to migrate item:", error);
        }
      }
      this.cartItems = [];
      await this.fetchCartCount();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.CART });
    },

  },
});
