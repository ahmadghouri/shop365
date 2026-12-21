import { defineStore } from "pinia";
import { userApi } from "@/api/modules/user.api";
import { orderApi } from "@/api/modules/order.api";
import { queryClient } from "@/api/queries/query-client";

export const useUserStore = defineStore("user", {
  state: () => ({
    users: [],
    groceryUsers: [],
    user: [],
    totalUsersCount: 0,
    todayUsersCount: 0,
    totalUsersPrevCount: 0,
    currentPage: 1,
    lastPage: 1,
    perPage: 10,
    loading: false,
    error: null,
  }),

  actions: {
    async getUsers(page = 1, perPage = 10) {
      try {
        this.loading = true;
        const response = await userApi.getAll({ page, per_page: perPage });
        const data = response.data;

        const users = data.users?.data || data.data?.data || [];
        this.users = page === 1 ? users : [...this.users, ...users];
        this.currentPage = data.users?.current_page || data.data?.current_page || 1;
        this.lastPage = data.users?.last_page || data.data?.last_page || 1;
        this.totalUsersCount = data.total_users_count || data.data?.total || 0;
        this.todayUsersCount = data.today_users_count || 0;
      } catch (error) {
        this.error = error.response?.data?.message || "An error occurred.";
      } finally {
        this.loading = false;
      }
    },

    async getUsersPreviousTwoDays() {
      try {
        const response = await userApi.getRecentUsers();
        const data = response.data.data || response.data;
        this.users = data.users || data;
        this.totalUsersPrevCount = data.total_count || 0;
        this.todayUsersCount = data.today_users_count || 0;
      } catch (error) {
        console.error(error);
      }
    },

    async deleteUser(id) {
      try {
        await userApi.delete(id);
        this.users = this.users.filter((u) => u.id !== id);
        queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
      } catch (error) {
        console.error(error);
      }
    },

    async fetchUsers() {
      this.loading = true;
      this.error = null;
      try {
        const response = await orderApi.getGroceryUsers();
        this.groceryUsers = response.data.data;
      } catch (error) {
        this.error = error instanceof Error ? error.message : "An error occurred";
      } finally {
        this.loading = false;
      }
    },
  },
});
