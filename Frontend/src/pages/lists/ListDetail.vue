<template>
  <!-- One grocery list — web copy of the mobile PackageDetailView + Package Cart -->
  <ProfileShell wide>
    <div v-if="isLoading" class="flex justify-center py-24">
      <span class="h-10 w-10 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
    </div>

    <div v-else-if="isError || !card" class="glass-card rounded-3xl p-10 text-center">
      <p class="font-semibold text-slate-900">This list could not be found</p>
      <router-link to="/home/lists" class="mt-3 inline-block text-sm font-semibold text-amber-700 hover:underline">Back to my lists</router-link>
    </div>

    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      <!-- ===== Products ===== -->
      <section class="min-w-0">
        <div class="mb-3 flex items-center justify-between">
          <p class="text-lg font-semibold text-slate-950">Products</p>
          <button type="button" class="acc-grad h-10 px-4 text-sm" @click="showAdd = true">
            <Plus :size="16" color="#171717" :stroke-width="2.6" />
            Add products
          </button>
        </div>

        <div v-if="!items.length" class="glass-card flex flex-col items-center rounded-[28px] px-6 py-12 text-center">
          <span class="flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100">
            <PackageOpen :size="30" color="#b77900" />
          </span>
          <p class="mt-4 text-lg font-semibold text-slate-950">This list is empty</p>
          <p class="mt-1 max-w-[300px] text-sm text-slate-500">Search grocery products and add the ones you buy every month.</p>
          <button type="button" class="acc-grad mt-5 h-11 px-6 text-sm" @click="showAdd = true">
            <Search :size="16" color="#171717" />
            Find products
          </button>
        </div>

        <div v-else class="space-y-3">
          <div v-for="item in items" :key="item._id" class="glass-card flex items-center gap-3 rounded-2xl p-3 pr-4">
            <span class="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/80">
              <img v-if="listProductImage(item.product_id)" :src="listProductImage(item.product_id)" alt="" class="h-full w-full object-contain" />
              <ShoppingBasket v-else :size="22" color="#94a3b8" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-xs text-slate-400">{{ item.product_id.business_id?.name || 'Grocery' }}</p>
              <p class="truncate text-[15px] font-semibold text-slate-950">{{ item.product_id.title }}</p>
              <p v-if="item.variant?.name" class="text-xs text-slate-500">{{ item.variant.name }}</p>
              <p class="mt-0.5 text-sm font-semibold text-slate-900">Rs {{ (listItemPrice(item) * item.quantity).toLocaleString() }}</p>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-2">
              <button type="button" class="text-slate-300 hover:text-red-500" title="Remove" @click="removeItem(item)">
                <X :size="18" />
              </button>
              <div class="flex items-center rounded-full bg-white/80 p-1">
                <button
                  type="button"
                  class="flex h-7 w-7 items-center justify-center rounded-full hover:bg-slate-100 disabled:opacity-40"
                  :disabled="item.quantity <= 1 || busyItem === item._id"
                  @click="setQty(item, item.quantity - 1)"
                >
                  <Minus :size="14" />
                </button>
                <span class="w-7 text-center text-sm font-semibold">{{ item.quantity }}</span>
                <button
                  type="button"
                  class="flex h-7 w-7 items-center justify-center rounded-full bg-[#FCD34D] hover:bg-[#fbbf24] disabled:opacity-40"
                  :disabled="busyItem === item._id"
                  @click="setQty(item, item.quantity + 1)"
                >
                  <Plus :size="14" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ===== Summary ===== -->
      <aside class="order-first space-y-4 lg:order-none lg:sticky lg:top-24 lg:self-start">
        <div class="rounded-[28px] bg-[#1D1D1D] p-5 text-white">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-amber-300">Grocery list</p>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="flex h-8 max-w-[150px] items-center gap-1 rounded-full bg-white/10 px-3 text-xs font-medium text-amber-200 transition hover:bg-white/20"
                title="Delivery address"
                @click="showAddress = true"
              >
                <MapPin :size="13" color="#FCD34D" />
                <span class="truncate">{{ addressLabel }}</span>
              </button>
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-red-500/30"
                title="Delete list"
                @click="confirmDelete = true"
              >
                <Trash2 :size="14" color="#fca5a5" />
              </button>
            </div>
          </div>
          <p class="mt-1.5 truncate text-xl font-semibold">{{ card.name }}</p>
          <div class="mt-4 flex items-center justify-between">
            <span class="text-sm text-slate-300">{{ items.length }} saved {{ items.length === 1 ? 'product' : 'products' }}</span>
            <span class="text-lg font-semibold text-amber-300">Rs {{ listTotal(card).toLocaleString() }}</span>
          </div>

          <!-- Auto-order date -->
          <div class="relative mt-4">
            <button
              type="button"
              class="flex w-full items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-left transition hover:bg-white/15"
              :aria-expanded="showCalendar"
              @click.stop="showCalendar = !showCalendar"
            >
              <span class="flex min-w-0 items-center gap-3">
                <CalendarClock :size="18" color="#FCD34D" />
                <span class="min-w-0">
                  <span class="block text-sm font-semibold">Auto-order</span>
                  <span class="block truncate text-xs text-slate-300">{{ card.auto_order_date ? 'Next order date' : 'Choose your next order date' }}</span>
                </span>
              </span>
              <span class="ml-3 flex shrink-0 items-center gap-1 text-sm font-semibold text-amber-300">
                {{ card.auto_order_date ? formatDay(card.auto_order_date) : 'Set date' }}
                <ChevronDown :size="15" class="transition" :class="showCalendar ? 'rotate-180' : ''" />
              </span>
            </button>
            <DatePopover
              v-if="showCalendar"
              class="absolute right-0 top-full z-30 mt-2"
              :model-value="card.auto_order_date"
              @select="saveAutoDate"
            />
          </div>
        </div>

        <div class="glass-card rounded-[28px] p-5">
          <p class="mb-3 font-semibold text-slate-900">Order summary</p>
          <div class="flex justify-between py-1 text-sm">
            <span class="text-slate-500">Subtotal</span>
            <span class="font-medium text-slate-900">Rs {{ (summary?.subtotal ?? listTotal(card)).toLocaleString() }}</span>
          </div>
          <div class="flex justify-between py-1 text-sm">
            <span class="text-slate-500">Delivery charges</span>
            <span class="font-medium" :class="(summary?.delivery || 0) > 0 ? 'text-slate-900' : 'text-emerald-600'">
              {{ (summary?.delivery || 0) > 0 ? `Rs ${summary.delivery.toLocaleString()}` : 'Free' }}
            </span>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-3">
            <span class="font-semibold text-slate-900">Total</span>
            <span class="text-xl font-bold text-slate-950">Rs {{ (summary?.total ?? listTotal(card)).toLocaleString() }}</span>
          </div>
          <button
            type="button"
            class="acc-grad mt-4 h-12 w-full rounded-2xl text-sm"
            :disabled="!items.length || orderingId === card._id"
            @click="orderList(card)"
          >
            <ShoppingCart :size="17" color="#171717" :stroke-width="2.4" />
            {{ orderingId === card._id ? 'Adding to cart…' : 'Order entire list' }}
          </button>
          <p class="mt-2 text-center text-xs text-slate-400">All products go to your cart, then you check out as usual.</p>
        </div>
      </aside>
    </div>

    <AddProductsModal v-if="showAdd && card" :card-id="card._id" @close="showAdd = false" @added="setCard" />

    <!-- Address picker -->
    <Teleport to="body">
      <div v-if="showAddress" class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="showAddress = false">
        <div class="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-[20px] bg-white px-6 pb-8 pt-5 sm:rounded-[20px]">
          <div class="mb-4 flex items-start justify-between">
            <div>
              <p class="text-xl font-bold text-slate-950">Choose address</p>
              <p class="mt-1 text-sm text-slate-400">Where should this list be delivered?</p>
            </div>
            <button type="button" class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200" @click="showAddress = false">
              <X :size="19" color="#334155" />
            </button>
          </div>
          <div class="-mx-1 flex-1 space-y-2 overflow-y-auto px-1">
            <p v-if="addressesLoading" class="py-6 text-center text-sm text-slate-400">Loading addresses…</p>
            <button
              v-for="a in addresses"
              :key="a._id"
              type="button"
              class="flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition"
              :class="a._id === addressId ? 'border-[#EAB308] bg-amber-50' : 'border-slate-200 hover:bg-slate-50'"
              @click="pickAddress(a)"
            >
              <MapPin :size="18" :color="a._id === addressId ? '#b77900' : '#94a3b8'" />
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-slate-900">{{ a.label || 'Address' }}</span>
                <span class="block truncate text-xs text-slate-500">{{ a.address }}</span>
              </span>
              <Check v-if="a._id === addressId" :size="18" color="#b77900" />
            </button>
            <p v-if="!addressesLoading && !addresses.length" class="py-6 text-center text-sm text-slate-400">No saved addresses yet.</p>
          </div>
          <router-link to="/home/profile/addresses" class="mt-4 text-center text-sm font-semibold text-amber-700 hover:underline">
            Add or edit addresses
          </router-link>
        </div>
      </div>
    </Teleport>

    <!-- Delete confirm -->
    <Teleport to="body">
      <div v-if="confirmDelete" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-6" @click.self="confirmDelete = false">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6 text-center">
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
            <Trash2 :size="24" color="#ef4444" />
          </span>
          <p class="mt-4 text-lg font-bold text-slate-900">Delete this list?</p>
          <p class="mt-1 text-sm text-slate-500">{{ card?.name }} and all saved items will be removed.</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="h-12 flex-1 rounded-full bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200" @click="confirmDelete = false">Cancel</button>
            <button type="button" class="h-12 flex-1 rounded-full bg-red-500 text-sm font-semibold text-white hover:bg-red-600" @click="deleteList">Delete</button>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import {
  CalendarClock, Check, ChevronDown, MapPin, Minus, PackageOpen, Plus, Search, ShoppingBasket, ShoppingCart, Trash2, X,
} from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import AddProductsModal from "@/components/lists/AddProductsModal.vue";
import DatePopover from "@/components/lists/DatePopover.vue";
import { useOrderList } from "@/components/lists/useOrderList";
import { accountApi } from "@/api/modules/account.api";
import { LIST_KEYS, listItemPrice, listProductImage, listTotal, monthlyListApi } from "@/api/modules/monthly-list.api";

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const id = computed(() => String(route.params.id));

const { data: card, isLoading, isError } = useQuery({
  queryKey: computed(() => LIST_KEYS.ONE(id.value)),
  queryFn: () => monthlyListApi.get(id.value),
});
const { data: summary } = useQuery({
  queryKey: computed(() => LIST_KEYS.SUMMARY(id.value)),
  queryFn: () => monthlyListApi.summary(id.value),
  enabled: computed(() => !!card.value),
});

const items = computed(() => (card.value?.items || []).filter((i) => i.product_id));
const addressId = computed(() => {
  const a = card.value?.address_id;
  return (a && typeof a === "object" ? a._id : a) || "";
});
const addressLabel = computed(() => {
  const a = card.value?.address_id;
  return card.value?.address_name || (a && typeof a === "object" && a.label) || "Address";
});

/** Put a fresh card from the server into the cache (and refresh the lists page + summary). */
const setCard = (fresh) => {
  if (fresh) queryClient.setQueryData(LIST_KEYS.ONE(id.value), fresh);
  queryClient.invalidateQueries({ queryKey: LIST_KEYS.SUMMARY(id.value) });
  queryClient.invalidateQueries({ queryKey: LIST_KEYS.ALL, exact: true });
};
const fail = (e, msg) => toast.error(e?.response?.data?.message || msg);

// ---- items ----
const busyItem = ref("");
const setQty = async (item, quantity) => {
  if (quantity < 1) return;
  busyItem.value = item._id;
  try {
    setCard(await monthlyListApi.updateItem(id.value, item._id, { quantity }));
  } catch (e) {
    fail(e, "Could not update the quantity");
  } finally {
    busyItem.value = "";
  }
};
const removeItem = async (item) => {
  try {
    setCard(await monthlyListApi.removeItem(id.value, item._id));
  } catch (e) {
    fail(e, "Could not remove the product");
  }
};

// ---- auto-order date ----
const formatDay = (iso) => new Date(iso).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });
const showCalendar = ref(false);
// close the calendar when clicking anywhere else
const closeCalendar = () => (showCalendar.value = false);
onMounted(() => document.addEventListener("click", closeCalendar));
onBeforeUnmount(() => document.removeEventListener("click", closeCalendar));
/** `day` is a Date from the calendar, or null to remove the date. */
const saveAutoDate = async (day) => {
  showCalendar.value = false;
  if (!day && !card.value.auto_order_date) return;
  try {
    const date = day ? day.toISOString() : null;
    setCard(await monthlyListApi.update(id.value, { name: card.value.name, auto_order_enabled: !!day, auto_order_date: date }));
    toast.success(day ? `Next order set for ${formatDay(date)}` : "Auto-order date removed");
  } catch (e) {
    fail(e, "Could not save the date");
  }
};

// ---- address ----
const showAddress = ref(false);
const { data: addressData, isLoading: addressesLoading } = useQuery({
  queryKey: ["account", "addresses"],
  queryFn: accountApi.addresses,
  enabled: showAddress,
});
const addresses = computed(() => addressData.value || []);
const pickAddress = async (a) => {
  try {
    setCard(await monthlyListApi.setAddress(id.value, a._id));
    showAddress.value = false;
  } catch (e) {
    fail(e, "Could not save the address");
  }
};

// ---- add / order / delete ----
const showAdd = ref(false);
const { orderingId, orderList } = useOrderList();
const confirmDelete = ref(false);
const deleteList = async () => {
  try {
    await monthlyListApi.remove(id.value);
    queryClient.invalidateQueries({ queryKey: LIST_KEYS.ALL, exact: true });
    toast.success("List deleted");
    router.replace("/home/lists");
  } catch (e) {
    fail(e, "Could not delete the list");
  }
};
</script>
