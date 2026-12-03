<template>
  <!-- Copy of the mobile app's NotificationPage -->
  <ProfileShell>
    <div v-if="unread" class="mb-3 flex items-center justify-between gap-3">
      <p class="text-sm font-medium text-slate-600">{{ unread }} unread</p>
      <button type="button" class="acc-grad h-9 px-3.5 text-xs !font-semibold" :disabled="markingAll" @click="markAll">
        <BellOff :size="14" color="#171717" />
        Mark all read
      </button>
    </div>

    <!-- Filter tabs (same as mobile) -->
    <div class="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      <button
        v-for="f in FILTERS"
        :key="f.key"
        type="button"
        class="flex h-10 shrink-0 items-center rounded-full px-4 text-[13px] transition"
        :class="filter === f.key
          ? 'bg-gradient-to-b from-[#FCD34D] to-[#EAB308] font-bold text-slate-950'
          : 'border-[1.5px] border-white bg-white/60 font-semibold text-slate-600 hover:bg-white'"
        @click="filter = f.key"
      >
        <component :is="f.icon" :size="15" :color="filter === f.key ? '#171717' : '#64748b'" />
        <span class="ml-1.5">{{ f.label }}</span>
        <span
          v-if="unreadIn(f.key)"
          class="ml-1.5 min-w-[18px] rounded-full px-1.5 text-center text-[10px] font-bold"
          :class="filter === f.key ? 'bg-slate-950 text-amber-300' : 'bg-[#EAB308] text-slate-950'"
        >{{ unreadIn(f.key) > 99 ? '99+' : unreadIn(f.key) }}</span>
      </button>
    </div>

    <div v-if="isLoading" class="flex justify-center py-16">
      <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
    </div>

    <!-- Empty state -->
    <div v-else-if="!visible.length" class="flex flex-col items-center px-6 pt-10 text-center">
      <!-- :key restarts the pop-in when the tab changes -->
      <EmptyArt :key="filter" :icon="activeFilter.icon" />
      <p class="mt-7 text-xl font-bold text-slate-950">{{ activeFilter.emptyTitle }}</p>
      <p class="mt-2 max-w-[280px] text-sm leading-5 text-slate-500">{{ activeFilter.emptyText }}</p>
      <button
        v-if="filter === 'all'"
        type="button"
        class="mt-7 flex h-11 items-center rounded-full border-[1.5px] border-white bg-white/60 px-5 text-sm font-semibold text-slate-900 hover:bg-white"
        @click="refreshAll"
      >
        <RefreshCw :size="15" class="mr-2" /> Refresh
      </button>
      <button v-else type="button" class="acc-grad mt-7 h-11 px-6 text-sm" @click="filter = 'all'">See all notifications</button>
    </div>

    <template v-else>
      <button
        v-for="n in visible"
        :key="n.id"
        type="button"
        class="glass-card mb-3 block w-full rounded-2xl text-left transition hover:-translate-y-px"
        :class="n.read ? 'opacity-70' : ''"
        @click="open(n)"
      >
        <div class="flex items-start px-4 py-4">
          <span class="mr-3 mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" :style="{ backgroundColor: meta(n).bg }">
            <component :is="meta(n).icon" :size="20" :color="meta(n).color" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="mb-0.5 flex items-center justify-between">
              <p class="mr-2 min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{{ n.title }}</p>
              <span class="shrink-0 text-xs text-slate-400">{{ timeAgo(n.created_at) }}</span>
            </div>
            <p class="line-clamp-2 text-xs leading-5 text-slate-500">{{ n.body }}</p>
          </div>
          <span v-if="!n.read" class="ml-2 mt-2 h-2 w-2 shrink-0 rounded-full bg-[#EAB308]"></span>
        </div>
      </button>

      <button
        v-if="hasNextPage"
        type="button"
        class="mx-auto mt-1 rounded-full bg-white/60 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-white"
        :disabled="isFetchingNextPage"
        @click="fetchNextPage()"
      >{{ isFetchingNextPage ? 'Loading...' : 'Load more' }}</button>
    </template>
  </ProfileShell>
</template>

<script setup>
import { computed, ref } from "vue";
import { useInfiniteQuery, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { Bell, BellOff, Briefcase, RefreshCw, ShieldAlert, ShieldCheck, ShoppingBag, Star, Tag, Truck } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import EmptyArt from "@/components/EmptyArt.vue";
import { accountApi } from "@/api/modules/account.api";

const router = useRouter();
const queryClient = useQueryClient();

const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
  queryKey: ["account", "notifications", "feed"],
  queryFn: ({ pageParam }) => accountApi.notifications(pageParam, 20),
  initialPageParam: 1,
  getNextPageParam: (last) => (last?.meta?.hasMore ? last.meta.page + 1 : undefined),
});
const items = computed(() => (data.value?.pages || []).flatMap((p) => p?.data || []));
const unread = computed(() => items.value.filter((n) => !n.read).length);
// ---- Filter tabs (same groups as the mobile app) ----
const FILTERS = [
  { key: "all", label: "All", icon: Bell, emptyTitle: "You're all caught up!", emptyText: "New order updates, offers and alerts will show up here." },
  { key: "orders", label: "Orders", icon: ShoppingBag, emptyTitle: "No order updates", emptyText: "Place an order and we will keep you posted at every step." },
  { key: "promotions", label: "Promotions", icon: Tag, emptyTitle: "No offers right now", emptyText: "Deals and discounts from your favourite shops will appear here." },
  { key: "services", label: "Services", icon: Briefcase, emptyTitle: "No service updates", emptyText: "Updates about rider, driver and vendor applications show up here." },
  { key: "account", label: "Account", icon: ShieldCheck, emptyTitle: "Nothing about your account", emptyText: "Login alerts and account messages will appear here." },
];
const categoryOf = (n) => {
  const t = String(n.type || "").toLowerCase();
  if (["order", "delivery", "review", "rider_cancel"].includes(t) || n.reference_type === "order") return "orders";
  if (["promo", "promotion", "offer", "discount"].includes(t)) return "promotions";
  if (["rider_application", "vendor", "provider", "driver", "service"].includes(t) || n.reference_type === "rider_application") return "services";
  return "account";
};
const filter = ref("all");
const activeFilter = computed(() => FILTERS.find((f) => f.key === filter.value) || FILTERS[0]);
const inFilter = (key) => (key === "all" ? items.value : items.value.filter((n) => categoryOf(n) === key));
const visible = computed(() => inFilter(filter.value));
const unreadIn = (key) => inFilter(key).filter((n) => !n.read).length;

const refreshAll = () => queryClient.invalidateQueries({ queryKey: ["account", "notifications"] });

// Same colours as the mobile TYPE_META
const TYPE_META = {
  order: { icon: ShoppingBag, bg: "#FEF9C3", color: "#B45309" },
  delivery: { icon: Truck, bg: "#DBEAFE", color: "#1D4ED8" },
  promo: { icon: Tag, bg: "#DCFCE7", color: "#15803D" },
  review: { icon: Star, bg: "#FEE2E2", color: "#B91C1C" },
  general: { icon: Bell, bg: "#F1F5F9", color: "#475569" },
  security: { icon: ShieldAlert, bg: "#FEF2F2", color: "#DC2626" },
};
const meta = (n) => TYPE_META[n.type] || TYPE_META.general;

const open = (n) => {
  if (!n.read) {
    n.read = true; // optimistic
    accountApi.markNotificationRead(n.id).then(refreshAll).catch(() => (n.read = false));
  }
  if (["order", "delivery"].includes(n.type) && n.reference_id) router.push("/home/orders");
  else if (n.type === "security") router.push("/home/profile/security");
};

const markingAll = ref(false);
const markAll = async () => {
  markingAll.value = true;
  try {
    await accountApi.markAllNotificationsRead();
    await refreshAll();
  } catch (e) {
    toast.error(e?.response?.data?.message || "Couldn't mark notifications as read");
  } finally {
    markingAll.value = false;
  }
};

const timeAgo = (d) => {
  if (!d) return "";
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(d).toLocaleDateString([], { day: "2-digit", month: "short" });
};
</script>

