<script setup>
import { computed } from "vue";
import { useInfiniteQuery } from "@tanstack/vue-query";
import { AlertCircle, Bike, Clock, Loader2, MapPin, PackageX, Phone, ShoppingCart, Store, Wallet } from "lucide-vue-next";
import { orderApi } from "@/api/modules/order.api";
import { listProductImage } from "@/api/modules/monthly-list.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import EmptyState from "@/components/dashboard/EmptyState.vue";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

/** One shop's orders for the period picked on the Business Statistics page. */
const props = defineProps({
  open: { type: Boolean, default: false },
  /** Row from the stats list: { id, name, total_revenue }. */
  business: { type: Object, default: null },
  /** all | today | week | month */
  filter: { type: String, default: "all" },
});
const emit = defineEmits(["update:open"]);

const TITLES = { all: "All Orders", today: "Today's Orders", week: "Last Week's Orders", month: "Last Month's Orders" };
const title = computed(() => TITLES[props.filter] || TITLES.all);

const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
  queryKey: computed(() => [...QUERY_KEYS.ADMIN_BUSINESS_ORDERS(props.business?.id), props.filter]),
  queryFn: ({ pageParam }) =>
    orderApi.getBusinessOrders(props.business.id, { filter: props.filter, page: pageParam }).then((r) => r.data.data),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.current_page < last.last_page ? last.current_page + 1 : undefined),
  enabled: computed(() => props.open && !!props.business),
});
const orders = computed(() => (data.value?.pages || []).flatMap((page) => page.orders));
const total = computed(() => data.value?.pages?.[0]?.total ?? 0);

const money = (n) => `PKR ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;
const STATUS_CLASS = {
  pending: "bg-amber-500/15 text-amber-700",
  confirmed: "bg-sky-500/15 text-sky-700",
  preparing: "bg-orange-500/15 text-orange-700",
  picked_up: "bg-violet-500/15 text-violet-700",
  out_for_delivery: "bg-violet-500/15 text-violet-700",
  delivered: "bg-emerald-500/15 text-emerald-700",
  cancelled: "bg-red-500/15 text-red-700",
};
const statusLabel = (s) => String(s || "").replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
const orderNo = (id) => `#${String(id).slice(-6).toUpperCase()}`;
const initials = (name) =>
  (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");
const time = (iso) =>
  new Date(iso).toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const address = (order) => {
  const a = order.delivery_address;
  if (a?.address) return [a.address, a.area, a.city].filter(Boolean).join(", ");
  const h = order.user?.household;
  return [h?.address, h?.town?.town_name].filter(Boolean).join(", ");
};
const options = (item) => [item.variant?.name, ...(item.extras || []).map((e) => `+ ${e.name}`)].filter(Boolean).join(" · ");
const hideBroken = (e) => (e.target.style.display = "none");
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="flex max-h-[88vh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl sm:rounded-2xl">
      <!-- Header -->
      <div class="border-b bg-muted/40 p-4 sm:p-5">
        <div class="flex items-center gap-3 pr-8">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Store class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <DialogTitle class="truncate text-lg leading-tight">{{ title }}</DialogTitle>
            <DialogDescription class="mt-0.5 truncate">{{ business?.name }}</DialogDescription>
          </div>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-3">
          <div class="flex items-center gap-3 rounded-xl border bg-background px-3 py-2.5 sm:px-4 sm:py-3">
            <ShoppingCart class="hidden h-5 w-5 shrink-0 text-sky-500 sm:block" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">Orders</p>
              <p class="truncate text-base font-bold leading-tight sm:text-lg">{{ isLoading ? "–" : total }}</p>
            </div>
          </div>
          <div class="flex items-center gap-3 rounded-xl border bg-background px-3 py-2.5 sm:px-4 sm:py-3">
            <Wallet class="hidden h-5 w-5 shrink-0 text-emerald-500 sm:block" />
            <div class="min-w-0">
              <p class="text-xs text-muted-foreground">Revenue <span class="whitespace-nowrap">(without cancelled)</span></p>
              <p class="truncate text-base font-bold leading-tight sm:text-lg">{{ money(business?.total_revenue) }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Orders -->
      <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <div v-if="isLoading" class="space-y-4">
          <Skeleton v-for="i in 3" :key="i" class="h-44 w-full rounded-xl" />
        </div>

        <div v-else-if="isError" class="flex flex-col items-center py-14 text-center">
          <AlertCircle class="mb-3 h-10 w-10 text-destructive" />
          <p class="mb-4 text-sm text-muted-foreground">Could not load the orders.</p>
          <Button variant="outline" size="sm" @click="refetch()">Try again</Button>
        </div>

        <EmptyState v-else-if="!orders.length" title="No orders" description="This shop has no orders in this period." :icon="PackageX" />

        <div v-else class="space-y-4">
          <article v-for="order in orders" :key="order.id" class="overflow-hidden rounded-xl border bg-card" :class="{ 'opacity-70': order.status === 'cancelled' }">
            <!-- Number, time, status -->
            <div class="flex items-center justify-between gap-3 px-4 pt-4">
              <div class="min-w-0">
                <p class="font-bold leading-tight" :title="order.id">Order {{ orderNo(order.id) }}</p>
                <p class="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock class="h-3 w-3" /> {{ time(order.created_at) }}</p>
              </div>
              <span class="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold" :class="STATUS_CLASS[order.status] || 'bg-muted text-muted-foreground'">
                {{ statusLabel(order.status) }}
              </span>
            </div>

            <!-- Customer -->
            <div class="flex items-center gap-3 px-4 py-3">
              <Avatar class="h-9 w-9 shrink-0">
                <AvatarFallback class="bg-primary/10 text-xs font-semibold text-primary">{{ initials(order.user?.name) }}</AvatarFallback>
              </Avatar>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium">{{ order.user?.name || "Deleted customer" }}</p>
                <p v-if="address(order)" class="flex items-start gap-1 text-xs text-muted-foreground">
                  <MapPin class="mt-0.5 h-3 w-3 shrink-0" /> <span class="line-clamp-2">{{ address(order) }}</span>
                </p>
              </div>
              <a v-if="order.user?.phone_no" :href="`tel:${order.user.phone_no}`" class="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <Phone class="h-3 w-3" /> {{ order.user.phone_no }}
              </a>
            </div>

            <!-- Items -->
            <ul class="divide-y border-y">
              <li v-for="item in order.items" :key="item.id" class="flex items-center gap-3 px-4 py-2.5">
                <div class="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                  <ShoppingCart class="h-4 w-4 text-muted-foreground" />
                  <img v-if="listProductImage(item.product)" :src="listProductImage(item.product)" alt="" loading="lazy" class="absolute inset-0 h-full w-full bg-white object-contain" @error="hideBroken" />
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium">{{ item.product?.title || "Deleted product" }}</p>
                  <p class="truncate text-xs text-muted-foreground">
                    {{ item.quantity }} × {{ money(item.price) }}<template v-if="options(item)"> · {{ options(item) }}</template>
                  </p>
                </div>
                <p class="shrink-0 text-sm font-semibold">{{ money(item.price * item.quantity) }}</p>
              </li>
            </ul>

            <!-- Total -->
            <div class="flex items-end justify-between gap-3 bg-muted/30 px-4 py-3">
              <div class="space-y-0.5 text-xs text-muted-foreground">
                <p v-if="order.rider" class="flex items-center gap-1"><Bike class="h-3 w-3" /> {{ order.rider.name }}</p>
                <p>Delivery {{ order.delivery_fee ? money(order.delivery_fee) : "free" }}</p>
                <p v-if="order.voucher_discount" class="text-emerald-600">Voucher − {{ money(order.voucher_discount) }}</p>
              </div>
              <div class="text-right">
                <p class="text-xs text-muted-foreground">Total</p>
                <p class="text-lg font-bold leading-tight" :class="{ 'line-through': order.status === 'cancelled' }">{{ money(order.total_price) }}</p>
              </div>
            </div>
          </article>

          <Button v-if="hasNextPage" variant="outline" class="w-full" :disabled="isFetchingNextPage" @click="fetchNextPage()">
            <Loader2 v-if="isFetchingNextPage" class="mr-2 h-4 w-4 animate-spin" />
            Show more orders ({{ total - orders.length }} left)
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
