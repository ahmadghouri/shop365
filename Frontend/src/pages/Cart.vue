<template>
  <!-- Cart + checkout on one page: items grouped by shop, then address, voucher, summary and "Place order" -->
  <ProfileShell wide>
    <!-- Loading -->
    <div v-if="loading" class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <div class="space-y-3">
        <div v-for="i in 3" :key="i" class="glass-card h-[96px] animate-pulse rounded-2xl"></div>
      </div>
      <div class="glass-card h-[320px] animate-pulse rounded-[28px]"></div>
    </div>

    <!-- Empty -->
    <div v-else-if="!items.length" class="flex flex-col items-center px-6 pt-10 text-center">
      <EmptyArt :icon="ShoppingCart" />
      <p class="mt-7 text-xl font-bold text-slate-950">Your cart is empty</p>
      <p class="mt-2 max-w-[300px] text-sm leading-5 text-slate-500">Add groceries, food and more from shops near you.</p>
      <router-link to="/home" class="acc-grad mt-7 h-12 px-7 text-sm">
        <Store :size="17" color="#171717" />
        Start shopping
      </router-link>
    </div>

    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <!-- ===== Items, one block per shop ===== -->
      <section class="min-w-0 space-y-5">
        <div class="flex items-end justify-between">
          <p class="text-lg font-semibold text-slate-950">
            My cart <span class="font-normal text-slate-400">· {{ itemCount }} {{ itemCount === 1 ? 'item' : 'items' }}</span>
          </p>
          <router-link to="/home" class="text-sm font-medium text-amber-700 hover:underline">Add more items</router-link>
        </div>

        <div v-for="g in groups" :key="g.id">
          <div class="mb-2 flex items-center justify-between px-1">
            <p class="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Store :size="15" color="#b77900" />
              {{ g.name }}
            </p>
            <p v-if="g.minimum > 0" class="text-xs" :class="g.subtotal >= g.minimum ? 'text-emerald-600' : 'text-amber-700'">
              {{ g.subtotal >= g.minimum ? 'Minimum order met' : `Add Rs ${(g.minimum - g.subtotal).toLocaleString()} more (min Rs ${g.minimum.toLocaleString()})` }}
            </p>
          </div>

          <div class="space-y-3">
            <div v-for="item in g.items" :key="item.id" class="glass-card flex items-center gap-3 rounded-2xl p-3 pr-4">
              <span class="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/80">
                <img v-if="item.image" :src="item.image" alt="" class="h-full w-full object-contain" @error="$event.target.style.visibility = 'hidden'" />
                <ShoppingBasket v-else :size="22" color="#94a3b8" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[15px] font-semibold text-slate-950">{{ item.title }}</p>
                <p v-if="item.options" class="truncate text-xs text-slate-500">{{ item.options }}</p>
                <p v-if="item.outOfStock" class="text-xs font-semibold text-red-500">Out of stock: lower the quantity or remove it</p>
                <p class="mt-0.5 text-sm font-semibold text-slate-900">
                  Rs {{ (item.unit * item.quantity).toLocaleString() }}
                  <span v-if="item.quantity > 1" class="text-xs font-normal text-slate-400">· Rs {{ item.unit.toLocaleString() }} each</span>
                </p>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-2">
                <button
                  type="button"
                  class="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-500 ring-1 ring-red-100 transition hover:bg-red-500 hover:text-white hover:ring-red-500 disabled:opacity-40"
                  title="Remove item"
                  aria-label="Remove item"
                  :disabled="busy === item.id"
                  @click="remove(item)"
                >
                  <Trash2 :size="15" />
                </button>
                <div class="flex items-center rounded-full bg-white/80 p-1">
                  <button
                    type="button"
                    class="flex h-7 w-7 items-center justify-center rounded-full hover:bg-slate-100 disabled:opacity-40"
                    :disabled="busy === item.id"
                    :title="item.quantity <= 1 ? 'Remove' : 'Less'"
                    @click="item.quantity <= 1 ? remove(item) : setQty(item, item.quantity - 1)"
                  >
                    <Trash2 v-if="item.quantity <= 1" :size="13" color="#ef4444" />
                    <Minus v-else :size="14" />
                  </button>
                  <span class="w-7 text-center text-sm font-semibold">{{ item.quantity }}</span>
                  <button
                    type="button"
                    class="flex h-7 w-7 items-center justify-center rounded-full bg-[#FCD34D] hover:bg-[#fbbf24] disabled:opacity-40"
                    :disabled="busy === item.id"
                    title="More"
                    @click="setQty(item, item.quantity + 1)"
                  >
                    <Plus :size="14" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ===== Checkout ===== -->
      <aside class="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <!-- Delivery address -->
        <div v-if="!isGuest" class="glass-card rounded-[28px] p-5">
          <div class="mb-3 flex items-center justify-between">
            <p class="font-semibold text-slate-900">Deliver to</p>
            <button v-if="addresses.length" type="button" class="text-sm font-medium text-amber-700 hover:underline" @click="showAddress = true">Change</button>
          </div>
          <div v-if="addressesLoading" class="h-14 animate-pulse rounded-2xl bg-white/70"></div>
          <div v-else-if="selectedAddress" class="flex items-start gap-3 rounded-2xl bg-white/70 p-3">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100">
              <MapPin :size="17" color="#b77900" />
            </span>
            <span class="min-w-0">
              <span class="block text-sm font-semibold text-slate-900">{{ selectedAddress.label || 'Address' }}</span>
              <span class="block text-xs leading-5 text-slate-500">{{ selectedAddress.address }}</span>
            </span>
          </div>
          <router-link
            v-else
            to="/home/profile/addresses"
            class="flex items-center gap-3 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-sm font-medium text-amber-800 hover:bg-amber-50"
          >
            <Plus :size="17" /> Add a delivery address
          </router-link>
        </div>

        <!-- Voucher -->
        <div v-if="!isGuest" class="glass-card rounded-[28px] p-5">
          <p class="mb-3 flex items-center gap-2 font-semibold text-slate-900">
            <TicketPercent :size="17" color="#b77900" /> Voucher
          </p>
          <div v-if="voucher.applied" class="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3">
            <span class="min-w-0">
              <span class="block text-sm font-semibold uppercase text-emerald-700">{{ voucher.applied }}</span>
              <span class="block text-xs text-emerald-600">Rs {{ voucher.discount.toLocaleString() }} off</span>
            </span>
            <button type="button" class="text-sm font-medium text-slate-500 hover:text-red-500" @click="clearVoucher">Remove</button>
          </div>
          <form v-else class="flex gap-2" @submit.prevent="applyVoucher">
            <input
              v-model.trim="voucher.code"
              placeholder="Enter code"
              class="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-sm uppercase outline-none placeholder:normal-case focus:border-[#EAB308]"
            />
            <button type="submit" class="h-11 rounded-full bg-[#111827] px-5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50" :disabled="!voucher.code || voucher.loading">
              {{ voucher.loading ? '…' : 'Apply' }}
            </button>
          </form>
          <p v-if="voucher.error" class="mt-2 text-xs text-red-500">{{ voucher.error }}</p>
        </div>

        <!-- Summary + place order -->
        <div class="glass-card rounded-[28px] p-5">
          <p class="mb-3 font-semibold text-slate-900">Order summary</p>
          <div class="flex justify-between py-1 text-sm">
            <span class="text-slate-500">Subtotal</span>
            <span class="font-medium text-slate-900">Rs {{ subtotal.toLocaleString() }}</span>
          </div>
          <div class="flex justify-between py-1 text-sm">
            <span class="text-slate-500">Delivery{{ groups.length > 1 ? ` (${groups.length} shops)` : '' }}</span>
            <span class="font-medium" :class="delivery > 0 ? 'text-slate-900' : 'text-emerald-600'">{{ delivery > 0 ? `Rs ${delivery.toLocaleString()}` : 'Free' }}</span>
          </div>
          <div v-if="voucher.applied" class="flex justify-between py-1 text-sm">
            <span class="text-slate-500">Voucher</span>
            <span class="font-medium text-emerald-600">− Rs {{ voucher.discount.toLocaleString() }}</span>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3">
            <span class="font-semibold text-slate-900">Total</span>
            <span class="text-xl font-bold text-slate-950">Rs {{ total.toLocaleString() }}</span>
          </div>

          <template v-if="isGuest">
            <router-link :to="{ path: '/register', query: { fromCart: 'true' } }" class="acc-grad mt-4 h-12 w-full rounded-2xl text-sm">
              Create account to order
            </router-link>
            <p class="mt-3 text-center text-xs text-slate-500">
              Already have an account?
              <router-link to="/login" class="font-semibold text-amber-700 hover:underline">Log in</router-link>
            </p>
          </template>
          <template v-else>
            <button type="button" class="acc-grad mt-4 h-12 w-full rounded-2xl text-sm" :disabled="placing || !selectedAddress" @click="checkout">
              {{ placing ? 'Placing order…' : `Place order · Rs ${total.toLocaleString()}` }}
            </button>
            <p class="mt-2 flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <Banknote :size="14" /> Cash on delivery
            </p>
          </template>
        </div>
      </aside>
    </div>

    <!-- Address picker -->
    <Teleport to="body">
      <div v-if="showAddress" class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="showAddress = false">
        <div class="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-[20px] bg-white px-6 pb-8 pt-5 sm:rounded-[20px]">
          <div class="mb-4 flex items-start justify-between">
            <div>
              <p class="text-xl font-bold text-slate-950">Deliver to</p>
              <p class="mt-1 text-sm text-slate-400">Choose one of your saved addresses</p>
            </div>
            <button type="button" class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200" @click="showAddress = false">
              <X :size="19" color="#334155" />
            </button>
          </div>
          <div class="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
            <button
              v-for="a in addresses"
              :key="a._id"
              type="button"
              class="flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition"
              :class="a._id === selectedAddress?._id ? 'border-[#EAB308] bg-amber-50' : 'border-slate-200 hover:bg-slate-50'"
              @click="pickAddress(a)"
            >
              <MapPin :size="18" :color="a._id === selectedAddress?._id ? '#b77900' : '#94a3b8'" />
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-slate-900">{{ a.label || 'Address' }}</span>
                <span class="block truncate text-xs text-slate-500">{{ a.address }}</span>
              </span>
              <Check v-if="a._id === selectedAddress?._id" :size="18" color="#b77900" />
            </button>
          </div>
          <router-link to="/home/profile/addresses" class="mt-4 text-center text-sm font-semibold text-amber-700 hover:underline">Add or edit addresses</router-link>
        </div>
      </div>
    </Teleport>

    <!-- Minimum order not met -->
    <Teleport to="body">
      <div v-if="blockedPrompt" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-6" @click.self="blockedPrompt = false">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6">
          <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100">
            <Store :size="22" color="#b77900" />
          </span>
          <p class="mt-4 text-lg font-bold text-slate-900">Minimum order not met</p>
          <div class="mt-2 space-y-1.5 text-sm text-slate-600">
            <p v-for="g in blocked" :key="g.id">
              <b class="font-semibold text-slate-900">{{ g.name }}</b> needs Rs {{ g.minimum.toLocaleString() }} — add Rs {{ (g.minimum - g.subtotal).toLocaleString() }} more.
            </p>
          </div>
          <div class="mt-6 flex flex-col gap-2">
            <button
              v-if="blocked.length < groups.length"
              type="button"
              class="acc-grad h-12 w-full text-sm"
              @click="placeOrder(blocked.map((g) => g.id))"
            >
              Order the rest now
            </button>
            <button type="button" class="h-12 w-full rounded-full bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200" @click="blockedPrompt = false">
              Add more items
            </button>
          </div>
          <p v-if="blocked.length < groups.length" class="mt-3 text-center text-xs text-slate-400">Items from these shops stay in your cart.</p>
        </div>
      </div>
    </Teleport>

    <!-- Shop closed: the server refused the order -->
    <Teleport to="body">
      <div v-if="closedShops" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-6" @click.self="closedShops = null">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6" role="dialog" aria-modal="true" aria-labelledby="shop-closed-title">
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
            <Store :size="24" color="#b77900" />
          </span>
          <p id="shop-closed-title" class="mt-4 text-center text-lg font-bold text-slate-900">
            {{ closedShops.length > 1 ? "Some shops are closed" : "Shop is closed" }}
          </p>
          <p class="mt-1 text-center text-sm text-slate-500">
            {{ closedWhen === "order" ? "Your order was not placed." : `You can't order from ${closedShops.length > 1 ? "these shops" : "this shop"} right now.` }}
          </p>
          <div class="mt-4 space-y-2.5">
            <div v-for="s in closedShops" :key="s.id" class="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
              <div class="flex items-center gap-2">
                <p class="flex-1 truncate font-semibold text-slate-900">{{ s.name }}</p>
                <span class="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">Closed</span>
              </div>
              <p class="mt-0.5 text-xs text-slate-500">{{ CLOSED_REASON[s.reason] || "Closed" }}</p>
              <div v-if="s.reason !== 'inactive' && s.opening_time && s.closing_time" class="mt-2.5 grid grid-cols-2 gap-2">
                <div class="rounded-xl bg-white px-3 py-2">
                  <p class="text-[10px] text-slate-400">Opens</p>
                  <p class="text-sm font-semibold text-slate-800">{{ s.opening_time }}</p>
                </div>
                <div class="rounded-xl bg-white px-3 py-2">
                  <p class="text-[10px] text-slate-400">Closes</p>
                  <p class="text-sm font-semibold text-slate-800">{{ s.closing_time }}</p>
                </div>
              </div>
            </div>
          </div>
          <div class="mt-6 flex flex-col gap-2">
            <button v-if="closedWhen === 'order' && openGroupsLeft > 0" type="button" class="acc-grad h-12 w-full text-sm" :disabled="placing"
              @click="placeOrder([...lastExcluded, ...closedShops.map((s) => s.id)])">
              Order from the other shops
            </button>
            <button type="button" class="h-12 w-full rounded-full bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200" @click="closedShops = null">
              Got it
            </button>
          </div>
          <p v-if="closedWhen === 'order' && openGroupsLeft > 0" class="mt-3 text-center text-xs text-slate-400">Items from closed shops stay in your cart.</p>
        </div>
      </div>
    </Teleport>

    <!-- Success -->
    <Teleport to="body">
      <div v-if="placed" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-6">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-7 text-center">
          <span class="success-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500">
            <Check :size="32" color="#fff" :stroke-width="3" />
          </span>
          <p class="mt-5 text-xl font-bold text-slate-950">Order placed!</p>
          <p class="mt-1 text-sm text-slate-500">
            {{ placed > 1 ? `${placed} orders were sent to the shops.` : 'Your order was sent to the shop.' }} You can follow it live.
          </p>
          <div class="mt-6 flex flex-col gap-2">
            <router-link to="/home/orders" class="acc-grad h-12 w-full text-sm">Track order</router-link>
            <router-link to="/home" class="flex h-12 w-full items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200">
              Continue shopping
            </router-link>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import confetti from "canvas-confetti";
import { Banknote, Check, MapPin, Minus, Plus, ShoppingBasket, ShoppingCart, Store, TicketPercent, Trash2, X } from "lucide-vue-next";
import EmptyArt from "@/components/EmptyArt.vue";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { accountApi } from "@/api/modules/account.api";
import { cartApi } from "@/api/modules/cart.api";
import { businessApi } from "@/api/modules/business.api";
import { orderApi } from "@/api/modules/order.api";
import { listProductImage } from "@/api/modules/monthly-list.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/stores/authStore";

const cartStore = useCartStore();
const queryClient = useQueryClient();
const authStore = useAuthStore();
const isGuest = computed(() => !authStore.isAuthenticated);

// ---- items ----
const loading = ref(true);
onMounted(async () => {
  try {
    await cartStore.getCartItems();
  } finally {
    loading.value = false;
  }
});

/** Server rows carry the product in `product_id`; guest rows keep it in `product`. */
const items = computed(() =>
  (cartStore.cartItems || [])
    .map((row) => {
      const p = (row.product_id && typeof row.product_id === "object" ? row.product_id : null) || row.product;
      if (!p) return null;
      const extras = row.extras || [];
      const unit = Number(row.variant?.price || p.final_price || p.price || 0) + extras.reduce((s, e) => s + Number(e.price || 0), 0);
      const biz = typeof p.business_id === "object" && p.business_id ? p.business_id : null;
      return {
        id: String(row.id || row._id),
        title: p.title || "Product",
        image: listProductImage(p),
        options: [row.variant?.name, ...extras.map((e) => e.name)].filter(Boolean).join(" · "),
        unit,
        quantity: Number(row.quantity || 1),
        // Server marks lines of POS-tracked items the shop can no longer cover.
        outOfStock: Boolean(row.out_of_stock),
        biz,
        bizId: String(biz?._id || p.business_id || "shop"),
      };
    })
    .filter(Boolean)
);
const itemCount = computed(() => items.value.reduce((s, i) => s + i.quantity, 0));

const groups = computed(() => {
  const map = new Map();
  for (const it of items.value) {
    const g = map.get(it.bizId) || {
      id: it.bizId,
      name: it.biz?.name || "Shop",
      delivery: Number(it.biz?.delivery_fee) || 0,
      minimum: Number(it.biz?.minimum_order) || 0,
      subtotal: 0,
      items: [],
    };
    g.items.push(it);
    g.subtotal += it.unit * it.quantity;
    map.set(it.bizId, g);
  }
  return [...map.values()];
});
const subtotal = computed(() => groups.value.reduce((s, g) => s + g.subtotal, 0));
const delivery = computed(() => groups.value.reduce((s, g) => s + g.delivery, 0));
const total = computed(() => Math.max(0, subtotal.value - (voucher.applied ? voucher.discount : 0)) + delivery.value);

const busy = ref("");
const setQty = async (item, quantity) => {
  busy.value = item.id;
  try {
    await cartStore.updateItemQuantity(item.id, quantity);
  } finally {
    busy.value = "";
  }
};
const remove = async (item) => {
  busy.value = item.id;
  try {
    await cartStore.removeItem(item.id);
  } finally {
    busy.value = "";
  }
};

// ---- address ----
const { data: addressData, isLoading: addressesLoading } = useQuery({
  queryKey: ["account", "addresses"],
  queryFn: accountApi.addresses,
  enabled: computed(() => !isGuest.value),
});
const addresses = computed(() => addressData.value || []);
const chosenAddressId = ref("");
const selectedAddress = computed(
  () => addresses.value.find((a) => a._id === chosenAddressId.value) || addresses.value.find((a) => a.is_active) || addresses.value[0] || null
);
const showAddress = ref(false);
const pickAddress = (a) => {
  chosenAddressId.value = a._id;
  showAddress.value = false;
};

// ---- voucher (checked by the server against the current cart) ----
const voucher = reactive({ code: "", applied: "", discount: 0, loading: false, error: "" });
const applyVoucher = async () => {
  voucher.loading = true;
  voucher.error = "";
  try {
    const res = await cartApi.applyVoucher({ voucher_code: voucher.code });
    voucher.applied = voucher.code;
    voucher.discount = Number(res.data?.discount || 0);
    toast.success(res.data?.message || "Voucher applied");
  } catch (e) {
    voucher.error = e?.response?.data?.action_required || e?.response?.data?.message || "This voucher can't be used";
  } finally {
    voucher.loading = false;
  }
};
const clearVoucher = () => Object.assign(voucher, { code: "", applied: "", discount: 0, error: "" });
// the cart changed → the voucher has to be checked again
watch(subtotal, (now, before) => {
  if (voucher.applied && before !== undefined && now !== before) {
    clearVoucher();
    toast.info("Your cart changed — please apply the voucher again.");
  }
});

// ---- place order ----
const blocked = computed(() => groups.value.filter((g) => g.minimum > 0 && g.subtotal < g.minimum));
const blockedPrompt = ref(false);
const placing = ref(false);
const placed = ref(0);

const checkout = () => {
  if (blocked.value.length) {
    blockedPrompt.value = true;
    return;
  }
  placeOrder([]);
};

// Filled when the server refuses the order because a shop is closed.
const CLOSED_REASON = {
  outside_hours: "Closed right now",
  closed_now: "Closed for a while by the shop",
  inactive: "Not taking orders on Shop365",
};
const closedShops = ref(null);
const closedWhen = ref("order"); // "order": refused by the server · "load": warning when the cart opens
const lastExcluded = ref([]);

// Warn as soon as the cart shows a closed shop (once per set of shops).
let checkedShops = "";
watch(
  () => groups.value.map((g) => g.id).filter((id) => id !== "shop").sort().join(","),
  async (key) => {
    if (!key || key === checkedShops) return;
    checkedShops = key;
    try {
      const res = await businessApi.closedCheck(key.split(","));
      const shops = res.data?.data?.shops || [];
      if (shops.length && !placing.value) {
        closedWhen.value = "load";
        closedShops.value = shops;
      }
    } catch {
      // Placing the order checks again, so a failed check never blocks anyone.
    }
  },
  { immediate: true },
);
const openGroupsLeft = computed(() => {
  if (!closedShops.value) return 0;
  const skip = new Set([...lastExcluded.value, ...closedShops.value.map((s) => s.id)]);
  return groups.value.filter((g) => !skip.has(g.id)).length;
});

const placeOrder = async (excluded) => {
  blockedPrompt.value = false;
  closedShops.value = null;
  lastExcluded.value = excluded;
  placing.value = true;
  try {
    const res = await orderApi.place({
      address_id: selectedAddress.value?._id,
      voucher_code: voucher.applied || undefined,
      excluded_business_ids: excluded.length ? excluded : undefined,
    });
    placed.value = Array.isArray(res.data) ? res.data.length || 1 : 1;
    clearVoucher();
    await Promise.all([cartStore.getCartItems(), cartStore.fetchCartCount()]);
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ORDERS });
    confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 }, colors: ["#FCD34D", "#EAB308", "#111827", "#10b981"] });
  } catch (e) {
    const data = e?.response?.data;
    if (data?.code === "SHOP_CLOSED" && Array.isArray(data.details?.shops) && data.details.shops.length) {
      closedWhen.value = "order";
      closedShops.value = data.details.shops;
      return;
    }
    toast.error(data?.message || "Could not place your order. Please try again.");
  } finally {
    placing.value = false;
  }
};
</script>

<style scoped>
.success-pop {
  animation: pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
@keyframes pop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .success-pop { animation: none; }
}
</style>
