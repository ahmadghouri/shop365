<template>
  <!-- Grocery lists — web copy of the mobile "List" tab (MonthlyGroceryPage) -->
  <ProfileShell wide>
    <!-- Banner -->
    <div class="relative overflow-hidden rounded-2xl bg-[#1D1D1D] px-6 py-6 sm:px-8">
      <div class="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-amber-400/15 blur-2xl"></div>
      <div class="relative flex flex-wrap items-center gap-4">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400">
          <PackageOpen :size="23" color="#171717" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-lg font-semibold text-white sm:text-xl">Never run out again</p>
          <p class="mt-0.5 text-sm text-slate-300">Build a list once. Reorder your essentials in a single tap.</p>
        </div>
        <button v-if="cards.length" type="button" class="acc-grad h-11 w-full px-5 text-sm sm:w-auto" @click="openCreate()">
          <Plus :size="17" color="#171717" :stroke-width="2.6" />
          New list
        </button>
      </div>
    </div>

    <p class="mb-3 mt-7 text-lg font-semibold text-slate-950">Your lists</p>

    <!-- Loading -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div v-for="i in 2" :key="i" class="glass-card h-[210px] animate-pulse rounded-[28px]"></div>
    </div>

    <!-- Error -->
    <button v-else-if="isError" type="button" class="glass-card w-full rounded-3xl p-8 text-center" @click="refetch()">
      <p class="font-semibold text-red-600">Lists could not be loaded</p>
      <p class="mt-1 text-sm text-slate-400">Tap to try again</p>
    </button>

    <!-- Empty -->
    <div v-else-if="!cards.length" class="flex flex-col items-center px-6 pt-4 text-center">
      <EmptyArt :icon="PackageOpen" />
      <p class="mt-7 text-xl font-bold text-slate-950">Create your first list</p>
      <p class="mt-2 max-w-[320px] text-sm leading-5 text-slate-500">
        Keep each home's grocery essentials organized in one reusable list.
      </p>
      <button type="button" class="acc-grad mt-7 h-12 px-7 text-sm" @click="openCreate()">
        <Plus :size="17" color="#171717" />
        Create new list
      </button>
    </div>

    <!-- Lists -->
    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <article v-for="card in cards" :key="card._id" class="glass-card flex flex-col rounded-[28px] p-5">
        <div class="flex items-center">
          <router-link :to="`/home/lists/${card._id}`" class="flex min-w-0 flex-1 items-center">
            <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100">
              <PackageOpen :size="25" color="#b77900" :stroke-width="2.2" />
            </span>
            <span class="ml-3 min-w-0">
              <span class="block truncate text-base font-semibold text-slate-950">{{ card.name }}</span>
              <span class="mt-0.5 block text-sm text-slate-400">
                {{ listQuantity(card) }} {{ listQuantity(card) === 1 ? 'item' : 'items' }} · Rs {{ listTotal(card).toLocaleString() }}
              </span>
            </span>
          </router-link>

          <!-- ⋯ menu -->
          <div class="relative">
            <button
              type="button"
              class="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-white/70"
              title="Manage list"
              @click="menuId = menuId === card._id ? '' : card._id"
            >
              <MoreHorizontal :size="20" />
            </button>
            <div v-if="menuId === card._id" class="absolute right-0 top-10 z-20 w-40 overflow-hidden rounded-2xl bg-white py-1 shadow-xl ring-1 ring-slate-100">
              <button type="button" class="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50" @click="openCreate(card)">
                <Pencil :size="15" /> Edit list
              </button>
              <button type="button" class="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50" @click="askDelete(card)">
                <Trash2 :size="15" /> Delete list
              </button>
            </div>
          </div>
        </div>

        <!-- Thumbnails -->
        <router-link :to="`/home/lists/${card._id}`" class="mt-4 flex gap-2">
          <template v-if="products(card).length">
            <span
              v-for="item in products(card).slice(0, 5)"
              :key="item._id"
              class="flex aspect-square min-w-0 max-w-[56px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-white/80"
            >
              <img v-if="listProductImage(item.product_id)" :src="listProductImage(item.product_id)" alt="" class="h-full w-full object-contain" />
              <ShoppingBasket v-else :size="20" color="#94a3b8" />
            </span>
            <span v-if="products(card).length > 5" class="flex aspect-square min-w-0 max-w-[56px] flex-1 items-center justify-center rounded-2xl bg-white/80 text-sm font-semibold text-slate-500">
              +{{ products(card).length - 5 }}
            </span>
          </template>
          <span v-else class="flex h-14 flex-1 items-center rounded-2xl border border-dashed border-slate-300 px-4 text-sm text-slate-400">
            No products yet — open the list to add some
          </span>
        </router-link>

        <p v-if="card.auto_order_enabled && card.auto_order_date" class="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarClock :size="14" color="#b77900" />
          Next auto-order: {{ formatDay(card.auto_order_date) }}
        </p>

        <button
          type="button"
          class="acc-grad mt-4 h-12 w-full rounded-2xl text-sm"
          :disabled="orderingId === card._id || !products(card).length"
          @click="orderList(card)"
        >
          <ShoppingCart :size="17" color="#171717" :stroke-width="2.4" />
          {{ orderingId === card._id ? 'Adding to cart…' : `Order entire list · Rs ${listTotal(card).toLocaleString()}` }}
        </button>
      </article>
    </div>

    <!-- click-away for the ⋯ menu -->
    <div v-if="menuId" class="fixed inset-0 z-10" @click="menuId = ''"></div>

    <ListFormModal v-if="form.open" :card="form.card" @close="form.open = false" @saved="onSaved" />

    <!-- Delete confirm -->
    <Teleport to="body">
      <div v-if="deleteTarget" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-6" @click.self="deleteTarget = null">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6 text-center">
          <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50">
            <Trash2 :size="24" color="#ef4444" />
          </span>
          <p class="mt-4 text-lg font-bold text-slate-900">Delete this list?</p>
          <p class="mt-1 text-sm text-slate-500">{{ deleteTarget.name }} and all saved items will be removed.</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="h-12 flex-1 rounded-full bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200" @click="deleteTarget = null">Cancel</button>
            <button
              type="button"
              class="h-12 flex-1 rounded-full bg-red-500 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60"
              :disabled="deleting"
              @click="confirmDelete"
            >{{ deleting ? 'Deleting…' : 'Delete' }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { CalendarClock, MoreHorizontal, PackageOpen, Pencil, Plus, ShoppingBasket, ShoppingCart, Trash2 } from "lucide-vue-next";
import EmptyArt from "@/components/EmptyArt.vue";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import ListFormModal from "@/components/lists/ListFormModal.vue";
import { LIST_KEYS, listProductImage, listQuantity, listTotal, monthlyListApi } from "@/api/modules/monthly-list.api";
import { useOrderList } from "@/components/lists/useOrderList";

const router = useRouter();
const queryClient = useQueryClient();

const { data, isLoading, isError, refetch } = useQuery({ queryKey: LIST_KEYS.ALL, queryFn: monthlyListApi.all });
const cards = computed(() => data.value || []);

const products = (card) => (card.items || []).filter((i) => i.product_id);
const formatDay = (iso) => new Date(iso).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });

// ---- create / edit ----
const form = reactive({ open: false, card: null });
const menuId = ref("");
const openCreate = (card = null) => {
  menuId.value = "";
  Object.assign(form, { open: true, card });
};
const onSaved = (card, created) => {
  form.open = false;
  queryClient.invalidateQueries({ queryKey: LIST_KEYS.ALL });
  if (created) router.push(`/home/lists/${card._id}`);
};

// ---- delete ----
const deleteTarget = ref(null);
const deleting = ref(false);
const askDelete = (card) => {
  menuId.value = "";
  deleteTarget.value = card;
};
const confirmDelete = async () => {
  deleting.value = true;
  try {
    await monthlyListApi.remove(deleteTarget.value._id);
    queryClient.invalidateQueries({ queryKey: LIST_KEYS.ALL });
    toast.success("List deleted");
    deleteTarget.value = null;
  } catch (e) {
    toast.error(e?.response?.data?.message || "Could not delete the list");
  } finally {
    deleting.value = false;
  }
};

// ---- order whole list ----
const { orderingId, orderList } = useOrderList();
</script>
