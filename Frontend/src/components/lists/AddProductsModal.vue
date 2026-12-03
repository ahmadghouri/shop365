<template>
  <!-- Search grocery products and add them to a list (mobile AddProductToListPage) -->
  <Teleport to="body">
    <div class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="$emit('close')">
      <div class="flex h-[85vh] w-full max-w-xl flex-col rounded-t-[20px] bg-white sm:h-[80vh] sm:rounded-[20px]">
        <div class="flex items-center gap-3 border-b border-slate-100 px-5 pb-4 pt-5">
          <div class="flex flex-1 items-center rounded-2xl bg-slate-100 px-4">
            <Search :size="18" color="#94a3b8" />
            <input
              ref="searchInput"
              v-model="search"
              type="search"
              placeholder="Search grocery products…"
              class="h-12 flex-1 bg-transparent px-3 text-slate-950 outline-none placeholder:text-slate-400"
            />
          </div>
          <button type="button" class="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200" title="Close" @click="$emit('close')">
            <X :size="19" color="#334155" />
          </button>
        </div>
  
        <div class="flex-1 overflow-y-auto px-5 py-4">
          <div v-if="!groceryId && categoriesLoading" class="flex justify-center py-16">
            <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
          </div>
          <p v-else-if="!groceryId" class="py-16 text-center text-sm text-slate-400">Grocery products are not available right now.</p>
          <div v-else-if="isFetching && !products.length" class="flex justify-center py-16">
            <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
          </div>
          <template v-else>
            <p class="mb-2 text-sm text-slate-400">
              {{ total.toLocaleString() }} {{ total === 1 ? 'result' : 'results' }}
              <template v-if="total > products.length"> · showing first {{ products.length }}, search to find more</template>
            </p>
            <div class="space-y-2">
              <div v-for="p in products" :key="pid(p)" class="rounded-3xl bg-slate-50 p-3">
                <div class="flex items-center">
                  <span class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white">
                    <img v-if="listProductImage(p)" :src="listProductImage(p)" alt="" class="h-full w-full object-contain" />
                    <ShoppingBasket v-else :size="22" color="#94a3b8" />
                  </span>
                  <div class="ml-3 min-w-0 flex-1">
                    <p class="truncate text-xs text-slate-400">{{ p.business_id?.name || 'Grocery' }}</p>
                    <p class="truncate text-[15px] font-semibold text-slate-950">{{ p.title }}</p>
                    <p class="mt-0.5 font-semibold text-slate-900">Rs {{ Number(p.final_price ?? p.price ?? 0).toLocaleString() }}</p>
                  </div>
                  <button
                    type="button"
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition disabled:opacity-60"
                    :class="justAdded === pid(p) ? 'bg-emerald-500' : 'bg-[#FCD34D] hover:bg-[#fbbf24]'"
                    :disabled="addingId === pid(p)"
                    :title="p.sizes?.length ? 'Choose a size' : 'Add to list'"
                    @click="p.sizes?.length ? (sizeFor = sizeFor === pid(p) ? '' : pid(p)) : add(p)"
                  >
                    <Check v-if="justAdded === pid(p)" :size="20" color="#fff" :stroke-width="3" />
                    <Plus v-else :size="20" color="#171717" :stroke-width="3" />
                  </button>
                </div>
  
                <!-- size / variant choice -->
                <div v-if="sizeFor === pid(p)" class="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                  <button
                    v-for="(s, i) in p.sizes"
                    :key="s._id || s.name || i"
                    type="button"
                    class="rounded-full bg-white px-3.5 py-2 text-sm font-medium text-slate-800 ring-1 ring-slate-200 hover:ring-[#EAB308]"
                    @click="add(p, { name: s.name, price: Number(s.price || 0) })"
                  >
                    {{ s.name }} · Rs {{ Number(s.price || 0).toLocaleString() }}
                  </button>
                  <button type="button" class="rounded-full px-3.5 py-2 text-sm text-slate-500 hover:bg-white" @click="add(p)">Default</button>
                </div>
              </div>
            </div>
            <p v-if="!products.length" class="py-10 text-center text-sm text-slate-400">
              {{ term ? 'No grocery products found' : 'No grocery products yet' }}
            </p>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { Check, Plus, Search, ShoppingBasket, X } from "lucide-vue-next";
import http from "@/api/http";
import { listProductImage, monthlyListApi } from "@/api/modules/monthly-list.api";

const props = defineProps({ cardId: { type: String, required: true } });
const emit = defineEmits(["close", "added"]);

const pid = (p) => String(p.id || p._id);

// only Grocery products can go in a list → find the Grocery category first
const { data: categories, isLoading: categoriesLoading } = useQuery({
  queryKey: ["categories", "all"],
  queryFn: () => http.get("/categories").then((r) => r.data.data || []),
});
const groceryId = computed(() => {
  const c = (categories.value || []).find((x) => String(x.name || "").trim().toLowerCase() === "grocery");
  return c ? String(c._id || c.id) : "";
});

const search = ref("");
const term = ref("");
let timer;
watch(search, (v) => {
  clearTimeout(timer);
  timer = setTimeout(() => (term.value = v.trim()), 350);
});
onBeforeUnmount(() => clearTimeout(timer));

const { data, isFetching } = useQuery({
  queryKey: computed(() => ["monthly-lists", "grocery-products", groceryId.value, term.value]),
  queryFn: () => monthlyListApi.categoryProducts(groceryId.value, term.value),
  enabled: computed(() => !!groceryId.value),
  placeholderData: (prev) => prev,
});
const products = computed(() => data.value?.products || []);
const total = computed(() => data.value?.total || 0);

const searchInput = ref(null);
onMounted(() => searchInput.value?.focus());

const addingId = ref("");
const justAdded = ref("");
const sizeFor = ref("");
const add = async (p, variant) => {
  addingId.value = pid(p);
  try {
    const card = await monthlyListApi.addItem(props.cardId, { product_id: pid(p), quantity: 1, ...(variant ? { variant } : {}) });
    emit("added", card);
    sizeFor.value = "";
    justAdded.value = pid(p);
    setTimeout(() => justAdded.value === pid(p) && (justAdded.value = ""), 1400);
    toast.success(`${p.title}${variant ? ` (${variant.name})` : ""} added to your list`);
  } catch (e) {
    toast.error(e?.response?.data?.message || "Could not add the product");
  } finally {
    addingId.value = "";
  }
};
</script>
