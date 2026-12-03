<template>
  <!-- Customer orders: filter tabs + order cards (detail / tracking / review sheets are the mobile ones) -->
  <ProfileShell wide>
    <!-- Loading: card skeletons -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div v-for="i in 4" :key="i" class="glass-card rounded-3xl p-5">
        <div class="flex items-center gap-3">
          <div class="h-12 w-12 animate-pulse rounded-2xl bg-white/70"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 w-1/2 animate-pulse rounded bg-white/70"></div>
            <div class="h-3 w-1/3 animate-pulse rounded bg-white/70"></div>
          </div>
        </div>
        <div class="mt-5 h-12 animate-pulse rounded-2xl bg-white/70"></div>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="isError" class="flex flex-1 flex-col items-center justify-center py-24">
      <p class="mb-4 text-center text-slate-500">Could not load orders.</p>
      <button type="button" class="rounded-full bg-amber-50 px-6 py-3 font-semibold text-amber-700" @click="refetch()">Retry</button>
    </div>

    <!-- Empty -->
    <div v-else-if="!orders.length" class="flex flex-1 flex-col items-center px-6 pt-10 text-center">
      <EmptyArt :icon="ShoppingBag" />
      <p class="mt-7 text-xl font-bold text-slate-950">No orders yet</p>
      <p class="mt-2 max-w-[300px] text-sm leading-5 text-slate-500">
        Hungry or need groceries? Your orders and their live status will show up here.
      </p>
      <router-link to="/home" class="acc-grad mt-7 h-12 px-7 text-sm">
        <Store :size="17" color="#171717" />
        Start shopping
      </router-link>
    </div>

    <template v-else>
      <!-- Filter tabs -->
      <div class="no-scrollbar -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          class="flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition"
          :class="tab === t.key ? 'bg-[#111827] text-white' : 'bg-white/70 text-slate-700 hover:bg-white'"
          @click="tab = t.key"
        >
          {{ t.label }}
          <span
            class="min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold"
            :class="tab === t.key ? 'bg-[#FCD34D] text-[#111827]' : 'bg-slate-100 text-slate-500'"
          >{{ counts[t.key] }}</span>
        </button>
      </div>

      <!-- Nothing in this tab -->
      <div v-if="!visibleOrders.length" class="glass-card flex flex-col items-center rounded-3xl px-6 py-14 text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/80">
          <component :is="activeTab.icon" :size="24" color="#b77900" />
        </span>
        <p class="mt-4 text-base font-semibold text-slate-900">{{ activeTab.emptyTitle }}</p>
        <p class="mt-1 text-sm text-slate-500">{{ activeTab.emptyText }}</p>
        <button type="button" class="mt-5 text-sm font-semibold text-amber-700 hover:underline" @click="tab = 'all'">See all orders</button>
      </div>

      <!-- Order cards -->
      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article
          v-for="order in visibleOrders"
          :key="order._id"
          class="glass-card flex cursor-pointer flex-col rounded-3xl p-5 transition hover:bg-white/50"
          @click="detailId = order._id"
        >
          <!-- Head: product thumbnails + shops + status -->
          <div class="flex items-start gap-3">
            <div class="flex shrink-0 -space-x-3">
              <template v-if="thumbs(order).length">
                <span
                  v-for="(src, i) in thumbs(order)"
                  :key="i"
                  class="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border-2 border-white bg-amber-50"
                >
                  <img :src="src" alt="" class="h-full w-full object-cover" />
                </span>
              </template>
              <span v-else class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80">
                <Store :size="20" color="#b77900" />
              </span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[15px] font-semibold text-slate-900">{{ order.vendors?.length ? order.vendors.join(', ') : 'Your order' }}</p>
              <p class="mt-0.5 truncate text-xs text-slate-400">#{{ shortId(order._id) }} · {{ formatDate(order.createdAt) }}</p>
            </div>
            <StatusBadge :status="order.status" />
          </div>

          <!-- Live progress while the order is on its way -->
          <div v-if="isActive(order)" class="mt-4">
            <div class="flex gap-1">
              <span
                v-for="n in TRACK_STEPS.length"
                :key="n"
                class="h-1.5 flex-1 rounded-full"
                :class="stepBarClass(order, n - 1)"
              ></span>
            </div>
            <p class="mt-2 text-xs text-slate-500">{{ TRACK_STEPS[statusToStep(order.status)] }}</p>
          </div>

          <!-- Items + total -->
          <div class="mt-4 flex items-end justify-between rounded-2xl bg-white/60 px-4 py-3">
            <div class="min-w-0">
              <p class="text-xs text-slate-400">{{ order.item_count || 0 }} {{ order.item_count === 1 ? 'item' : 'items' }}</p>
              <p class="truncate text-sm text-slate-600">{{ itemNames(order) }}</p>
            </div>
            <p class="ml-3 shrink-0 text-lg font-semibold text-slate-900">Rs {{ money(order.total_price) }}</p>
          </div>

          <!-- Actions -->
          <div class="mt-4 flex items-center gap-2">
            <button type="button" class="mr-auto flex items-center gap-0.5 text-sm font-medium text-slate-500 hover:text-slate-900" @click.stop="detailId = order._id">
              Details <ChevronRight :size="15" />
            </button>
            <template v-if="isActive(order)">
              <button type="button" class="acc-grad h-10 px-5 text-sm !font-semibold" @click.stop="trackId = order._id">
                <MapPin :size="15" color="#171717" />
                Track order
              </button>
            </template>
            <template v-else>
              <button
                type="button"
                class="h-10 rounded-full border border-slate-200 bg-white/70 px-4 text-sm font-medium text-slate-700 transition hover:bg-white"
                @click.stop="trackId = order._id"
              >{{ order.status === 'delivered' ? 'Rate order' : 'View status' }}</button>
              <button
                type="button"
                class="flex h-10 items-center gap-1.5 rounded-full bg-[#111827] px-4 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
                :disabled="reorderingId === order._id"
                @click.stop="reorder(order)"
              >
                <RotateCcw :size="14" />
                {{ reorderingId === order._id ? 'Adding…' : 'Reorder' }}
              </button>
            </template>
          </div>
        </article>
      </div>
    </template>

    <!-- ============ Detail sheet (OrderDetailModal) ============ -->
    <Teleport to="body">
      <div v-if="detailId" class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="detailId = null">
        <div class="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-[20px] bg-white px-5 pb-8 pt-4 sm:rounded-[20px]">
          <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200 sm:hidden"></div>
          <div class="mb-4 flex items-center justify-between">
            <div>
              <p class="text-xl font-bold text-slate-900">Order #{{ shortId(detailId) }}</p>
              <p v-if="detail" class="mt-0.5 text-xs text-slate-400">{{ formatDate(detail.createdAt) }}</p>
            </div>
            <button type="button" class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200" @click="detailId = null">
              <X :size="18" color="#334155" />
            </button>
          </div>
  
          <div v-if="detailLoading" class="flex justify-center py-10">
            <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
          </div>
  
          <div v-else-if="detail" class="-mx-1 overflow-y-auto px-1">
            <div class="mb-4 flex items-center justify-between">
              <span class="text-sm text-slate-500">Status</span>
              <StatusBadge :status="detail.status" />
            </div>
  
            <p class="mb-2 text-sm font-semibold text-slate-700">Items</p>
            <div v-for="g in groupedItems" :key="g.vendor" class="mb-2">
              <p class="mb-1 mt-2 text-xs font-semibold uppercase tracking-widest text-slate-400">{{ g.vendor }}</p>
              <div v-for="(item, i) in g.items" :key="item._id || i" class="flex items-center justify-between border-b border-slate-100 py-3">
                <div class="flex min-w-0 flex-1 items-center">
                  <span class="mr-3 flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50">
                    <img v-if="itemImage(item)" :src="itemImage(item)" alt="" class="h-12 w-12 object-contain" />
                    <Package v-else :size="18" color="#b77900" />
                  </span>
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-slate-900">{{ item.product_id?.title || 'Product' }}</p>
                    <p v-if="item.variant?.name || item.extras?.length" class="truncate text-xs text-slate-500">
                      {{ [item.variant?.name, ...(item.extras || []).map((e) => `+ ${e.name}`)].filter(Boolean).join(" · ") }}
                    </p>
                    <p class="text-xs text-slate-400">Rs {{ money(item.price) }} × {{ item.quantity }}</p>
                  </div>
                </div>
                <span class="ml-2 text-sm font-semibold text-slate-900">Rs {{ money((item.price || 0) * item.quantity) }}</span>
              </div>
            </div>
  
            <div class="mt-4 rounded-2xl bg-slate-50 p-4">
              <template v-if="detail.delivery_charge > 0">
                <div class="flex justify-between border-b border-slate-100 py-1 text-sm">
                  <span class="text-slate-500">Subtotal</span>
                  <span class="text-slate-700">Rs {{ money((detail.total_amount || 0) - detail.delivery_charge) }}</span>
                </div>
                <div class="flex justify-between border-b border-slate-100 py-1 text-sm">
                  <span class="text-slate-500">Delivery</span>
                  <span class="text-slate-700">Rs {{ money(detail.delivery_charge) }}</span>
                </div>
              </template>
              <div class="flex justify-between pt-2">
                <span class="text-base font-semibold text-slate-900">Total</span>
                <span class="text-base font-bold text-slate-900">Rs {{ money(detail.total_amount) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ============ Tracking sheet (OrderTrackingModal) ============ -->
    <Teleport to="body">
      <div v-if="trackId" class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="trackId = null">
        <div class="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[20px] bg-white sm:rounded-[20px]">
          <!-- Live map while out for delivery; otherwise the decorative status band -->
          <div class="relative shrink-0 overflow-hidden" :class="showLiveMap ? 'h-72 sm:h-80' : 'track-band h-36'">
            <template v-if="showLiveMap">
              <LiveTrackingMap ref="trackMap" class="absolute inset-0" :rider="trackRiderPos" :destination="trackDestination" />
              <!-- Distance / waiting chip -->
              <div class="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
                <span class="flex items-center gap-2 rounded-full bg-[#141414] px-4 py-2 text-xs font-semibold text-white shadow-lg">
                  <span class="relative flex h-2 w-2">
                    <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EAB308] opacity-75"></span>
                    <span class="relative inline-flex h-2 w-2 rounded-full bg-[#EAB308]"></span>
                  </span>
                  {{ trackRiderPos ? `Rider is ${riderDistance}` : "Waiting for the rider's location…" }}
                </span>
              </div>
              <button
                v-if="!trackMap?.fallback"
                type="button"
                class="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow-md hover:bg-white"
                title="Recentre"
                @click="trackMap?.frame()"
              >
                <LocateFixed :size="19" color="#141414" />
              </button>
            </template>
            <template v-else>
              <span class="absolute left-[42%] top-[40%] flex h-4 w-4">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EAB308] opacity-60"></span>
                <span class="relative inline-flex h-4 w-4 rounded-full bg-[#EAB308]"></span>
              </span>
              <span class="absolute left-[68%] top-[62%] h-4 w-4 rounded-full border-[3px] border-white bg-[#141414] shadow-lg"></span>
            </template>
            <button
              type="button"
              class="absolute left-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 shadow-md hover:bg-white"
              @click="trackId = null"
            >
              <ChevronLeft :size="20" color="#141414" />
            </button>
          </div>
  
          <div class="flex-1 overflow-y-auto bg-white px-5 pt-6" :class="showLiveMap ? 'pt-5' : '-mt-6 rounded-t-3xl'">
            <div v-if="!trackOrder" class="flex justify-center py-10">
              <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
            </div>
  
            <template v-else>
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-xs font-semibold text-slate-400">{{ trackCancelled || trackOrder.status === 'delivered' ? 'Order status' : 'Arriving in' }}</p>
                  <p class="mt-0.5 text-2xl font-bold text-slate-900">{{ trackEta }}</p>
                  <p class="mt-0.5 text-xs text-slate-400">Order #{{ shortId(trackOrder._id) }}</p>
                </div>
                <span class="rounded-full px-4 py-2 text-xs font-bold" :class="trackCancelled ? 'bg-red-50 text-red-600' : 'bg-[#EAB308] text-slate-900'">
                  {{ statusLabel(trackOrder.status) }}
                </span>
              </div>
  
              <!-- Rider card -->
              <div v-if="showRider" class="mt-5 flex items-center rounded-3xl bg-[#F7F7F5] p-4">
                <span class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200">
                  <img v-if="trackOrder.rider?.image" :src="trackOrder.rider.image" alt="" class="h-12 w-12 object-cover" />
                  <Bike v-else :size="20" color="#64748b" />
                </span>
                <div class="ml-3 min-w-0 flex-1">
                  <p class="truncate text-sm font-bold text-slate-900">{{ trackOrder.rider?.name || 'Delivery partner' }}</p>
                  <p class="text-xs text-slate-400">Your rider</p>
                </div>
                <a
                  v-if="trackOrder.rider?.phone_no"
                  :href="`tel:${trackOrder.rider.phone_no}`"
                  class="flex h-11 w-11 items-center justify-center rounded-full bg-[#141414] hover:bg-black"
                  title="Call rider"
                >
                  <Phone :size="18" color="#EAB308" />
                </a>
              </div>
  
              <!-- Cancelled note -->
              <div v-if="trackCancelled" class="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                This order was cancelled{{ trackOrder.cancel_reason ? `: ${trackOrder.cancel_reason}` : '.' }}
              </div>
  
              <!-- Timeline -->
              <div class="mt-6 pb-4">
                <div v-for="(title, i) in TRACK_STEPS" :key="title" class="flex gap-3.5">
                  <div class="flex flex-col items-center">
                    <span
                      class="flex h-8 w-8 items-center justify-center rounded-full"
                      :class="stepDone(i) ? 'bg-slate-900' : stepActive(i) ? 'bg-[#EAB308]' : 'bg-[#E5E5E5]'"
                    >
                      <Check v-if="stepDone(i)" :size="16" color="#EAB308" :stroke-width="3" />
                      <span v-else-if="stepActive(i)" class="h-3 w-3 rounded-full bg-[#141414]"></span>
                    </span>
                    <span v-if="i < TRACK_STEPS.length - 1" class="h-9 w-0.5" :style="{ backgroundColor: stepDone(i) ? '#1e1e2e' : '#E5E5E5' }"></span>
                  </div>
                  <div class="pb-5">
                    <p class="text-sm font-bold" :class="stepDone(i) || stepActive(i) ? 'text-[#141414]' : 'text-slate-400'">{{ title }}</p>
                    <p v-if="(stepDone(i) || stepActive(i)) && stepTime(i)" class="text-xs text-slate-400">{{ stepTime(i) }}</p>
                  </div>
                </div>
              </div>
  
              <!-- Rate (after delivery, like the mobile tracking page) -->
              <button
                v-if="trackOrder.status === 'delivered'"
                type="button"
                class="acc-grad mb-8 h-12 w-full text-sm"
                @click="openReview"
              >
                <Star :size="17" color="#171717" />
                Rate your experience
              </button>
            </template>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ============ Review (ReviewModal) ============ -->
    <div v-if="review.open" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6">
      <div class="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-[20px] bg-white p-6">
        <div class="flex items-center justify-between">
          <p class="text-xl font-bold text-slate-900">Rate your experience</p>
          <button type="button" class="p-1 text-slate-500 hover:text-slate-700" @click="review.open = false">
            <X :size="20" />
          </button>
        </div>

        <div v-if="review.businessId" class="mt-5">
          <p class="text-sm font-semibold text-slate-900">How was your order?</p>
          <div class="mt-3 flex gap-1.5">
            <button v-for="n in 5" :key="n" type="button" @click="review.orderRating = n">
              <Star :size="30" color="#EAB308" :fill="n <= review.orderRating ? '#EAB308' : 'transparent'" />
            </button>
          </div>
          <textarea
            v-model="review.orderComment"
            rows="2"
            placeholder="Tell us about the food/order…"
            class="mt-3 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#EAB308]"
          ></textarea>
        </div>

        <div v-if="review.hasRider" class="mt-5 border-t border-slate-100 pt-4">
          <div class="flex items-center">
            <span class="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-xs text-slate-400">
              <img v-if="review.riderImage" :src="review.riderImage" alt="" class="h-10 w-10 object-cover" />
              <template v-else>{{ (review.riderName?.[0] || 'R').toUpperCase() }}</template>
            </span>
            <div class="ml-2">
              <p class="text-sm font-semibold text-slate-900">Rate your rider</p>
              <p class="text-xs text-slate-500">{{ review.riderName || 'Delivery rider' }}</p>
            </div>
          </div>
          <div class="mt-3 flex gap-1.5">
            <button v-for="n in 5" :key="n" type="button" @click="review.riderRating = n">
              <Star :size="30" color="#EAB308" :fill="n <= review.riderRating ? '#EAB308' : 'transparent'" />
            </button>
          </div>
          <textarea
            v-model="review.riderComment"
            rows="2"
            placeholder="How was the delivery? (optional)"
            class="mt-3 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-[#EAB308]"
          ></textarea>
        </div>

        <p v-if="review.error" class="mt-3 text-sm text-red-500">{{ review.error }}</p>

        <button type="button" class="acc-grad mt-5 h-12 w-full text-base" :disabled="review.submitting" @click="submitReview">
          {{ review.submitting ? 'Submitting…' : 'Submit Feedback' }}
        </button>
        <button type="button" class="mt-3 w-full py-1 text-sm text-slate-400 hover:text-slate-600" @click="review.open = false">Maybe later</button>
      </div>
    </div>
  </ProfileShell>
</template>

<script setup>
import { computed, defineAsyncComponent, defineComponent, h, reactive, ref, watch } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import {
  Bike, Check, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock, LocateFixed, MapPin, Package, Phone, RotateCcw, ShoppingBag, Star, Store, X,
} from "lucide-vue-next";
import EmptyArt from "@/components/EmptyArt.vue";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { orderApi } from "@/api/modules/order.api";
import { reviewApi } from "@/api/modules/review.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useCartStore } from "@/store/cartStore";
import { API_BASE_URL } from "@/config/api";
import { liveRiderPositions } from "@/realtime/socket";

// Leaflet is only loaded when a live map is actually shown.
const LiveTrackingMap = defineAsyncComponent(() => import("@/components/orders/LiveTrackingMap.vue"));

const router = useRouter();
const queryClient = useQueryClient();
const cartStore = useCartStore();

// ---- Status badge (mobile STATUS_MAP) ----
const STATUS_MAP = {
  pending: { label: "Pending", cls: "bg-amber-100 text-amber-700" },
  confirmed: { label: "Confirmed", cls: "bg-sky-100 text-sky-700" },
  preparing: { label: "Preparing", cls: "bg-blue-100 text-blue-700" },
  picked_up: { label: "Picked up", cls: "bg-purple-100 text-purple-700" },
  out_for_delivery: { label: "Out for delivery", cls: "bg-[#EAB308] text-slate-900" },
  delivered: { label: "Delivered", cls: "bg-emerald-100 text-emerald-700" },
  cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-600" },
};
const statusLabel = (s) => STATUS_MAP[s]?.label || s;
const StatusBadge = defineComponent({
  props: { status: String },
  setup: (props) => () =>
    h(
      "span",
      { class: `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_MAP[props.status]?.cls || "bg-slate-100 text-slate-600"}` },
      [h("span", { class: "h-1.5 w-1.5 rounded-full bg-current opacity-70" }), statusLabel(props.status)]
    ),
});

// ---- Helpers ----
const shortId = (id) => String(id || "").slice(-6).toUpperCase();
const money = (n) => Number(n || 0).toLocaleString();
const formatDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-PK", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const toImg = (v) => (!v ? "" : /^https?:\/\//.test(v) ? v : `${API_BASE_URL}/uploads/${String(v).replace(/^\/?(uploads\/)?/, "")}`);
const itemImage = (item) => toImg(item.product_id?.image_url);

// ---- Orders list ----
const { data, isLoading, isError, refetch } = useQuery({
  queryKey: QUERY_KEYS.ORDERS,
  queryFn: () => orderApi.getAll().then((r) => r.data.data || []),
});
const orders = computed(() =>
  [...(Array.isArray(data.value) ? data.value : [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
);

// ---- Tabs ----
const ACTIVE = ["pending", "confirmed", "preparing", "processing", "picked_up", "shipped", "out_for_delivery"];
const isActive = (o) => ACTIVE.includes(o.status);
const TABS = [
  { key: "all", label: "All", icon: ShoppingBag, emptyTitle: "No orders", emptyText: "" },
  { key: "active", label: "Active", icon: Clock, emptyTitle: "Nothing on the way", emptyText: "Orders you place will show their live status here." },
  { key: "delivered", label: "Delivered", icon: CircleCheck, emptyTitle: "No delivered orders yet", emptyText: "Completed orders will be listed here." },
  { key: "cancelled", label: "Cancelled", icon: CircleX, emptyTitle: "No cancelled orders", emptyText: "None of your orders were cancelled." },
];
const tab = ref("all");
const activeTab = computed(() => TABS.find((t) => t.key === tab.value));
const inTab = (o, key) => key === "all" || (key === "active" ? isActive(o) : o.status === key);
const counts = computed(() => Object.fromEntries(TABS.map((t) => [t.key, orders.value.filter((o) => inTab(o, t.key)).length])));
const visibleOrders = computed(() => orders.value.filter((o) => inTab(o, tab.value)));

// card thumbnails + item names (from the list's `previews`)
const thumbs = (o) => (o.previews || []).map((p) => toImg(p.image_url)).filter(Boolean).slice(0, 3);
const itemNames = (o) => (o.previews || []).map((p) => p.title).filter(Boolean).join(", ") || "Tap to see items";
const stepBarClass = (o, i) => {
  const cur = statusToStep(o.status);
  return i < cur ? "bg-[#111827]" : i === cur ? "progress-now bg-[#EAB308]" : "bg-white/80";
};

// ---- Reorder ----
const reorderingId = ref("");
const reorder = async (order) => {
  reorderingId.value = order._id;
  try {
    const res = await cartStore.reorder(order._id);
    toast.success(res?.message || "Items added to your cart");
    router.push("/home/cart");
  } catch (e) {
    toast.error(e?.response?.data?.message || "Failed to reorder. Please try again.");
  } finally {
    reorderingId.value = "";
  }
};

// ---- Order detail ----
const fetchOrder = (id) => orderApi.getById(id).then((r) => r.data.data || r.data);
const detailId = ref(null);
const { data: detail, isLoading: detailLoading } = useQuery({
  queryKey: computed(() => QUERY_KEYS.ORDER(detailId.value)),
  queryFn: () => fetchOrder(detailId.value),
  enabled: computed(() => !!detailId.value),
});
const groupedItems = computed(() => {
  const groups = {};
  (detail.value?.items || []).forEach((item) => {
    const biz = item.product_id?.business_id;
    const vendor = (typeof biz === "object" && biz?.name) || "Provider";
    (groups[vendor] ||= []).push(item);
  });
  return Object.entries(groups).map(([vendor, items]) => ({ vendor, items }));
});

// ---- Tracking ----
const TRACK_STEPS = ["Order placed", "Order confirmed", "Preparing your order", "Picked up by rider", "Out for delivery", "Delivered"];
const STEP_KEYS = ["pending", "confirmed", "preparing", "picked_up", "out_for_delivery", "delivered"];
const statusToStep = (s) =>
  ({ pending: 0, confirmed: 1, preparing: 2, processing: 2, picked_up: 3, shipped: 3, out_for_delivery: 4, delivered: TRACK_STEPS.length, cancelled: -1 })[s] ?? 0;

const trackId = ref(null);
const { data: trackDetail } = useQuery({
  queryKey: computed(() => QUERY_KEYS.ORDER(trackId.value)),
  queryFn: () => fetchOrder(trackId.value),
  enabled: computed(() => !!trackId.value),
  // keep the timeline fresh while the order is still moving
  refetchInterval: (q) => (["delivered", "cancelled"].includes(q.state.data?.status) ? false : 15000),
});
const trackOrder = computed(() => {
  if (!trackId.value) return null;
  const listed = orders.value.find((o) => o._id === trackId.value);
  return trackDetail.value ? { ...listed, ...trackDetail.value, vendors: listed?.vendors } : listed;
});
const trackCancelled = computed(() => trackOrder.value?.status === "cancelled");
const trackEta = computed(() => {
  const s = trackOrder.value?.status;
  return s === "delivered" ? "Delivered" : s === "cancelled" ? "Cancelled" : statusLabel(s);
});
const showRider = computed(() => ["picked_up", "out_for_delivery", "delivered"].includes(trackOrder.value?.status) && trackOrder.value?.rider);

// ---- Live map (while the order is out for delivery) ----
const coords = (p) =>
  p && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude)) && p.latitude !== null && p.longitude !== null
    ? { latitude: Number(p.latitude), longitude: Number(p.longitude) }
    : null;
const trackDestination = computed(() => coords(trackOrder.value?.delivery_address));
// Newest point: the live socket one, else the last position the server knows.
const trackRiderPos = computed(() => coords(liveRiderPositions[trackId.value]) || coords(trackOrder.value?.rider?.location));
const showLiveMap = computed(() => trackOrder.value?.status === "out_for_delivery" && !!trackDestination.value);
const trackMap = ref(null);

// Straight-line distance, good enough for "about 1.2 km away".
function km(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude), dLng = rad(b.longitude - a.longitude);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const riderDistance = computed(() => {
  if (!trackRiderPos.value || !trackDestination.value) return "";
  const d = km(trackRiderPos.value, trackDestination.value);
  return d < 1 ? `${Math.max(50, Math.round((d * 1000) / 50) * 50)} m away` : `${d.toFixed(1)} km away`;
});

// A live point can arrive before this sheet knows the order left the shop.
watch(
  () => liveRiderPositions[trackId.value],
  (p) => {
    if (p && trackOrder.value && trackOrder.value.status !== "out_for_delivery") {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ORDER(trackId.value) });
    }
  },
);
const currentStep = computed(() => statusToStep(trackOrder.value?.status));
const stepDone = (i) => (currentStep.value >= TRACK_STEPS.length ? true : i < currentStep.value);
const stepActive = (i) => !trackCancelled.value && i === currentStep.value && currentStep.value < TRACK_STEPS.length;
const stepTime = (i) => {
  const hist = {};
  (trackOrder.value?.status_history || []).forEach((x) => (hist[x.status] = x.at));
  const at = hist[STEP_KEYS[i]] || (i === 0 ? trackOrder.value?.createdAt : "");
  return at ? new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
};

// ---- Review ----
const review = reactive({
  open: false, orderId: "", businessId: "", hasRider: false, riderName: "", riderImage: "",
  orderRating: 0, orderComment: "", riderRating: 0, riderComment: "", submitting: false, error: "",
});
const openReview = () => {
  const o = trackOrder.value;
  const biz = o?.items?.[0]?.product_id?.business_id;
  Object.assign(review, {
    open: true,
    orderId: o._id,
    businessId: (typeof biz === "object" ? biz?._id : biz) || "",
    hasRider: !!o.rider,
    riderName: o.rider?.name || "",
    riderImage: o.rider?.image || "",
    orderRating: 0, orderComment: "", riderRating: 0, riderComment: "", error: "",
  });
};
const submitReview = async () => {
  review.error = "";
  if (review.businessId && review.orderRating < 1) return (review.error = "Please tap the stars to rate your order.");
  if (review.businessId && !review.orderComment.trim()) return (review.error = "Please write a short comment about your order.");
  if (review.hasRider && review.riderRating < 1) return (review.error = "Please tap the stars to rate your rider.");
  review.submitting = true;
  try {
    if (review.businessId) {
      await reviewApi.create({ business_id: review.businessId, order_id: review.orderId, rating: review.orderRating, comments: review.orderComment.trim() });
    }
    if (review.hasRider) {
      await reviewApi.createRider({ order_id: review.orderId, rating: review.riderRating, comments: review.riderComment.trim() });
    }
    queryClient.invalidateQueries({ queryKey: ["account", "reviews"] });
    review.open = false;
    toast.success("Thank you! Your feedback has been submitted.");
  } catch (e) {
    review.error = e?.response?.data?.message || "Could not submit your review. Please try again.";
  } finally {
    review.submitting = false;
  }
};
</script>

<style scoped>
.no-scrollbar {
  scrollbar-width: none;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
/* the current step of an active order gently pulses */
.progress-now {
  animation: now 1.6s ease-in-out infinite;
}
@keyframes now {
  50% { opacity: 0.45; }
}
@media (prefers-reduced-motion: reduce) {
  .progress-now { animation: none; }
}
.track-band {
  background-color: #e8eee9;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.55) 2px, transparent 2px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.55) 2px, transparent 2px);
  background-size: 34px 34px;
}
</style>
