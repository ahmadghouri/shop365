<template>
  <div class="relative">
    <!-- Existing Navigation -->
    <nav class="nav-glass sticky top-0 px-4 py-3 lg:py-3.5">
      <!-- content lines up with the page (same max width as home + footer) -->
      <div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 lg:px-5">
      <!-- Mobile menu -->
      <button type="button" class="nav-icon-btn flex lg:hidden" aria-label="Open menu" @click.stop="toggleSidebar">
        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <!-- Logo -->
      <button type="button" class="flex-1 text-center text-2xl font-bold lg:flex-none lg:text-left" @click="moveToHome">
        <span class="text-yellow-500">Shop</span><span class="text-[#111827]">365</span>
      </button>

      <!-- Right side -->
      <div class="flex items-center">
        <!-- Desktop links -->
        <div class="hidden items-center gap-1 lg:flex">
          <router-link to="/home" class="nav-link" exact-active-class="nav-link-active">Home</router-link>
          <router-link to="/home/orders" class="nav-link" active-class="nav-link-active">Orders</router-link>
          <router-link to="/home/lists" class="nav-link" :class="{ 'nav-link-active': $route.path.startsWith('/home/lists') }">Lists</router-link>
        </div>

        <!-- Divider -->
        <span class="mx-7 hidden h-9 w-px bg-slate-300/80 lg:block"></span>

        <!-- Cart -->
        <router-link to="/home/cart" class="navbar-cart-icon nav-icon-btn relative flex" aria-label="Cart">
          <svg class="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" />
            <circle cx="9" cy="20" r="1.2" /><circle cx="17" cy="20" r="1.2" />
          </svg>
          <span
            v-if="cartStore.cartCount > 0"
            class="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#EAB308] px-1 text-[10px] font-bold text-[#111827] ring-2 ring-white"
          >{{ cartStore.cartCount > 99 ? '99+' : cartStore.cartCount }}</span>
        </router-link>

        <!-- Profile (round, grey) -->
        <router-link
          :to="authStore.isAuthenticated ? '/home/profile' : '/login'"
          class="ml-2 hidden h-12 w-12 items-center justify-center rounded-full bg-slate-900/[0.06] text-[#111827] transition hover:bg-slate-900/10 sm:flex"
          :aria-label="authStore.isAuthenticated ? 'Profile' : 'Log in'"
        >
          <svg class="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7">
            <circle cx="12" cy="8" r="3.6" />
            <path stroke-linecap="round" d="M5 20c.9-3.6 3.7-5.4 7-5.4s6.1 1.8 7 5.4" />
          </svg>
        </router-link>
      </div>
      </div>
    </nav>

    <!-- Sidebar for mobile screens -->
    <transition name="slide-left">
      <div v-if="sidebarOpen" ref="sidebarRef" class="fixed inset-0 bg-black/50 z-40 flex lg:hidden" @click="closeSidebar">
        <div class="bg-white w-64 h-full p-6 shadow-lg relative" @click.stop>
          <!-- Close Button -->
          <button @click="toggleSidebar" class="absolute top-4 right-4 focus:outline-none text-black">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" class="w-6 h-6">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <!-- Sidebar Links -->
          <ul class="mt-12 space-y-6">
            <li>
              <router-link to="/home" class="text-lg text-gray-800">
                <button @click="toggleSidebar">Home</button>
              </router-link>
            </li>
            <li>
              <router-link to="/home/profile" class="text-lg text-gray-800">
                <button @click="toggleSidebar">Profile</button>
              </router-link>
            </li>
            <li>
              <router-link to="/home/orders" class="text-lg text-gray-800">
                <button @click="toggleSidebar">View Orders</button>
              </router-link>
            </li>
            <li>
              <router-link to="/home/lists" class="text-lg text-gray-800">
                <button @click="toggleSidebar">My Lists</button>
              </router-link>
            </li>
          </ul>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from "vue";
import { useCartStore } from "../store/cartStore";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/authStore";

const cartStore = useCartStore();
const authStore = useAuthStore();
const router = useRouter();
const sidebarOpen = ref(false);

watch(
  () => cartStore.cartCount,
  (newCount) => {
    console.log("Cart count updated:", newCount);
  }
);

const toggleSidebar = () => {
  sidebarOpen.value = !sidebarOpen.value;
};

const moveToHome = () => {
  router.push("/home");
};

const closeSidebar = () => {
  sidebarOpen.value = false;
};

onMounted(() => {
  if (authStore.isAuthenticated) {
    cartStore.fetchCartCount();
  }
});
</script>

<style scoped>
/* Navbar uses the exact same glass as the product cards (.glass-light) */
.nav-glass {
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1.5px solid #fff;
}


/* Links + icon buttons (clean, muted style) */
.nav-link {
  padding: 10px 20px;
  border-radius: 9999px;
  font-size: 15px;
  color: #475569;
  transition: background-color 0.15s ease, color 0.15s ease;
}
/* hover + current page: soft grey pill, dark text */
.nav-link:hover,
.nav-link-active {
  background: rgba(15, 23, 42, 0.06);
  color: #0f172a;
}
.nav-link-active {
  font-weight: 500;
}
/* display comes from Tailwind classes (flex / lg:hidden) so breakpoints work */
.nav-icon-btn {
  height: 44px;
  width: 44px;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: #0f172a;
  transition: background-color 0.15s ease;
}
.nav-icon-btn:hover {
  background: rgba(15, 23, 42, 0.06);
}

/* Existing transition styles */
.slide-left-enter-active,
.slide-left-leave-active {
  transition: all 0.3s ease-in-out;
}

.slide-left-enter,
.slide-left-leave-to {
  transform: translateX(-100%);
}

/* News Ticker Animation */
@keyframes ticker {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-100%);
  }
}

.animate-ticker {
  animation: ticker 40s linear infinite;
  display: flex;
  min-width: max-content;
}

.animate-ticker:hover {
  animation-play-state: paused;
}

/* Optional: Add a fading gradient overlay */
.bg-gradient-to-r::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  width: 100px;
  background: linear-gradient(to right, transparent, rgba(220, 38, 38, 1));
  pointer-events: none;
}

</style>
