<template>
  <!-- Profile hub: same flow as the mobile app (hero + settings → sub-pages), web-polished layout -->
  <ProfileShell wide>
    <div class="min-w-0 space-y-6">
      <!-- ============ Identity hero ============ -->
      <section class="hero relative overflow-hidden rounded-[28px] p-5 text-white sm:p-7">
        <span class="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-white/[0.06]"></span>
        <span class="pointer-events-none absolute -right-6 -top-10 h-36 w-36 rounded-full border border-white/[0.06]"></span>

        <div class="relative flex items-center gap-4 sm:gap-6">
          <label class="group relative shrink-0 cursor-pointer" title="Change photo">
            <div class="avatar-ring rounded-full p-[3px]">
              <div class="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#2a2a2a] sm:h-24 sm:w-24">
                <img v-if="user.image" :src="user.image" alt="" class="h-full w-full object-cover" />
                <span v-else class="text-2xl font-bold text-amber-300 sm:text-3xl">{{ initials }}</span>
              </div>
            </div>
            <span class="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#1D1D1D] bg-amber-400 transition group-hover:scale-110">
              <span v-if="uploading" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-900 border-t-transparent"></span>
              <Camera v-else :size="14" color="#171717" />
            </span>
            <input type="file" accept="image/*" class="sr-only" :disabled="uploading" @change="onAvatarChange" />
          </label>

          <div class="min-w-0 flex-1">
            <p class="text-xs font-medium text-amber-300/90 sm:text-sm">{{ greeting }}</p>
            <p class="truncate text-xl font-bold sm:text-3xl">{{ user.name || 'User' }}</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span v-if="user.phone_no" class="chip"><Phone :size="12" class="shrink-0" />{{ user.phone_no }}</span>
              <span v-if="user.email" class="chip max-w-full"><Mail :size="12" class="shrink-0" /><span class="truncate">{{ user.email }}</span></span>
            </div>
          </div>

          <router-link to="/home/profile/edit" class="acc-grad hidden h-11 shrink-0 px-5 text-sm sm:flex">
            <PencilLine :size="16" color="#171717" />
            Edit profile
          </router-link>
        </div>

        <div class="relative mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
          <router-link
            to="/home/profile/addresses"
            class="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10 transition hover:bg-white/[0.12]"
          >
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15">
              <MapPin :size="18" color="#FCD34D" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[11px] uppercase tracking-wider text-white/40">Delivering to</span>
              <span class="block truncate text-sm font-medium text-white/90">{{ address }}</span>
            </span>
            <ChevronRight :size="16" class="shrink-0 text-white/40" />
          </router-link>

          <div class="grid grid-cols-3 gap-2">
            <router-link v-for="s in stats" :key="s.label" :to="s.to" class="rounded-2xl bg-white/[0.07] px-2 py-2.5 text-center ring-1 ring-white/10 transition hover:bg-white/[0.12]">
              <p class="text-lg font-bold text-amber-300">{{ s.value }}</p>
              <p class="text-[11px] text-white/50">{{ s.label }}</p>
            </router-link>
          </div>
        </div>
      </section>

      <!-- ============ Settings (two columns on desktop) ============ -->
      <div class="grid gap-5 lg:grid-cols-2 lg:items-start">
        <section v-for="group in groups" :key="group.title" class="min-w-0" :class="group.span">
          <h2 class="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{{ group.title }}</h2>
          <div class="glass-card overflow-hidden rounded-3xl bg-white/50">
            <router-link
              v-for="(item, i) in group.items"
              :key="item.to"
              :to="item.to"
              class="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/70 sm:px-5"
              :class="i < group.items.length - 1 ? 'border-b border-slate-900/[0.05]' : ''"
            >
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" :class="item.tile">
                <component :is="item.icon" :size="19" :color="item.color" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[15px] font-semibold text-slate-950">{{ item.label }}</span>
                <span class="block truncate text-xs text-slate-500">{{ item.hint }}</span>
              </span>
              <span v-if="item.badge" class="rounded-full bg-[#EAB308] px-2 py-0.5 text-[11px] font-bold text-slate-900">{{ item.badge }}</span>
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition group-hover:bg-white">
                <ChevronRight :size="18" class="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
              </span>
            </router-link>
          </div>
        </section>
      </div>

      <!-- ============ Logout ============ -->
      <div class="glass-card flex flex-col gap-3 rounded-3xl bg-white/50 p-4 sm:flex-row sm:items-center sm:px-5">
        <div class="min-w-0 flex-1">
          <p class="truncate text-[15px] font-semibold text-slate-950">Signed in as {{ user.name || 'User' }}</p>
          <p class="text-xs text-slate-400">SHOP365 · v1.0.0</p>
        </div>
        <button
          type="button"
          class="flex items-center justify-center gap-2 rounded-full border border-red-100 bg-red-50 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100"
          @click="showLogout = true"
        >
          <LogOut :size="17" />
          Logout
        </button>
      </div>
    </div>

    <!-- Logout confirm -->
    <Teleport to="body">
      <div v-if="showLogout" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6" @click.self="showLogout = false">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6 text-center">
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <LogOut :size="24" color="#ef4444" />
          </span>
          <p class="mt-4 text-xl font-bold text-slate-900">Logout?</p>
          <p class="mt-1 text-sm leading-6 text-slate-500">Are you sure you want to logout from your account?</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50" @click="showLogout = false">Cancel</button>
            <button type="button" class="flex-1 rounded-full bg-red-500 py-3 font-semibold text-white hover:bg-red-600" @click="logout">Logout</button>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import {
  Bell, Camera, ChevronRight, ListChecks, LockKeyhole, LogOut, Mail, MapPin, PencilLine, Phone, Receipt, Shield, Star,
  UserRound,
} from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { authApi } from "@/api/modules/auth.api";
import { userApi } from "@/api/modules/user.api";
import { orderApi } from "@/api/modules/order.api";
import { accountApi } from "@/api/modules/account.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useAuthStore } from "@/stores/authStore";

const router = useRouter();
const authStore = useAuthStore();
const queryClient = useQueryClient();

const { data: profile } = useQuery({
  queryKey: QUERY_KEYS.PROFILE,
  queryFn: () => authApi.profile().then((r) => r.data.data),
});
const user = computed(() => profile.value?.user || {});
const initials = computed(() =>
  String(user.value.name || "User").split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
);

const { data: addresses } = useQuery({ queryKey: ["account", "addresses"], queryFn: accountApi.addresses });
const address = computed(() => {
  const list = Array.isArray(addresses.value) ? addresses.value : [];
  const active = list.find((a) => a.is_active) || list[0];
  return active?.address || user.value.address || "Add a delivery address";
});

const { data: orders } = useQuery({
  queryKey: QUERY_KEYS.ORDERS,
  queryFn: () => orderApi.getAll().then((r) => r.data.data || r.data || []),
});
const { data: reviews } = useQuery({ queryKey: ["account", "reviews"], queryFn: accountApi.myReviews });
const { data: notifPage } = useQuery({
  queryKey: ["account", "notifications", 1],
  queryFn: () => accountApi.notifications(1, 50),
});
const unread = computed(() => (notifPage.value?.data || []).filter((n) => !n.read).length);

const stats = computed(() => {
  const list = Array.isArray(orders.value) ? orders.value : [];
  return [
    { label: "Orders", value: list.length, to: "/home/orders" },
    { label: "Active", value: list.filter((o) => !["delivered", "cancelled"].includes(o.status)).length, to: "/home/orders" },
    { label: "Reviews", value: Array.isArray(reviews.value) ? reviews.value.length : 0, to: "/home/profile/reviews" },
  ];
});

const greeting = computed(() => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
});

const amber = { tile: "bg-amber-100/80", color: "#b77900" };
const groups = computed(() => [
  {
    title: "Account",
    items: [
      { to: "/home/profile/edit", label: "Edit Profile", hint: "Name, email, photo and birthday", icon: UserRound, ...amber },
      { to: "/home/profile/addresses", label: "Address", hint: "Manage your delivery addresses", icon: MapPin, ...amber },
      { to: "/home/profile/password", label: "Change Password", hint: "Update your login password", icon: LockKeyhole, ...amber },
    ],
  },
  {
    title: "Activity",
    // desktop: right column, beside Account + Privacy
    span: "lg:col-start-2 lg:row-span-2 lg:row-start-1",
    items: [
      { to: "/home/orders", label: "Order History", hint: "Track and reorder past orders", icon: Receipt, tile: "bg-sky-100", color: "#0369a1" },
      { to: "/home/lists", label: "My Lists", hint: "Grocery lists you reorder", icon: ListChecks, tile: "bg-amber-100", color: "#b77900" },
      { to: "/home/profile/reviews", label: "My Reviews", hint: "Your ratings & feedback", icon: Star, tile: "bg-purple-100", color: "#7c3aed" },
      { to: "/home/profile/notifications", label: "Notifications", hint: "Order updates and offers", icon: Bell, tile: "bg-emerald-100", color: "#047857", badge: unread.value || "" },
    ],
  },
  {
    title: "Privacy",
    items: [
      { to: "/home/profile/security", label: "Security", hint: "Devices logged in to your account", icon: Shield, tile: "bg-rose-100", color: "#be123c" },
    ],
  },
]);

const uploading = ref(false);
const onAvatarChange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
  if (file.size > 2 * 1024 * 1024) return toast.error("Photo must be smaller than 2MB");
  uploading.value = true;
  try {
    const fd = new FormData();
    fd.append("image", file);
    await userApi.uploadAvatar(user.value.id || user.value._id, fd);
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });
    toast.success("Photo updated");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Your photo could not be saved");
  } finally {
    uploading.value = false;
  }
};

const showLogout = ref(false);
const logout = () => {
  authStore.logout();
  router.push("/login");
};
</script>

<style scoped>
.hero {
  background:
    radial-gradient(120% 80% at 100% 0%, rgba(251, 191, 36, 0.28) 0%, rgba(251, 191, 36, 0) 55%),
    radial-gradient(90% 70% at 0% 100%, rgba(234, 179, 8, 0.14) 0%, rgba(234, 179, 8, 0) 60%),
    #1d1d1d;
  box-shadow: 0 18px 40px -18px rgba(15, 23, 42, 0.55);
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.08);
  padding: 4px 10px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
}
.avatar-ring {
  background: linear-gradient(140deg, #fde68a, #eab308 55%, #a16207);
}
</style>
