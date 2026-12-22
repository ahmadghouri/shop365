import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { authApi } from "@/api/modules/auth.api";
import { useCartStore } from "../store/cartStore";
import { connectRealtime, disconnectRealtime } from "../realtime/socket";

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);
  const token = ref(null);
  const role = ref(null);

  const initializeStore = () => {
    const storedToken = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (storedToken && storedUser) {
      setLoginData(storedToken, JSON.parse(storedUser));
    }
  };

  const login = async (phone_no, password) => {
    try {
      const response = await authApi.login({ phone_no, password });
      const { token: newToken, data } = response.data;

      setLoginData(newToken, data);

      const cartStore = useCartStore();
      await cartStore.migrateGuestCart();

      return { success: true, role: data.role };
    } catch (error) {
      return {
        success: false,
        errors: error.response?.data?.errors || {},
        message: error.response?.data?.message || "Invalid credentials",
      };
    }
  };

  const logout = () => {
    const cartStore = useCartStore();
    cartStore.cartItems = [];
    cartStore.cartCount = 0;
    setLoginData(null, null);
  };


  const setLoginData = (tokenValue = null, userValue = null) => {
    const roleValue = userValue?.role;

    token.value = tokenValue;
    user.value = userValue;
    role.value = roleValue;

    if (tokenValue) {
      localStorage.setItem("token", tokenValue);
      localStorage.setItem("user", JSON.stringify(userValue));
      localStorage.setItem("role", roleValue);
      connectRealtime(tokenValue, roleValue);
    } else {
      disconnectRealtime();
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("role");
    }
  };

  /** Keep the signed-in user's own details (shown in the menu) in step after an edit. */
  const updateUser = (changes) => {
    if (!user.value) return;
    user.value = { ...user.value, ...changes };
    localStorage.setItem("user", JSON.stringify(user.value));
  };

  const isAuthenticated = computed(() => !!token.value);


  return {
    user, token, role, login, logout, updateUser, isAuthenticated, initializeStore,
  };
});
