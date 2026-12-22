<template>
  <!-- Quick "+" for products with sizes/extras: pick a size, quantity, add. -->
  <Teleport to="body">
    <Transition name="qa">
      <div
        v-if="product"
        class="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
        @click.self="close"
      >
        <div
          class="qa-panel flex max-h-[85vh] w-full flex-col rounded-t-[28px] bg-white shadow-2xl sm:max-w-md sm:rounded-[28px]"
          role="dialog"
          aria-modal="true"
          :aria-label="`Add ${product.title}`"
        >
          <div class="flex items-start justify-between gap-3 px-6 pt-6">
            <div class="min-w-0">
              <h3 class="truncate text-xl font-semibold text-[#141414]">{{ product.title }}</h3>
              <p v-if="sizes.length" class="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Choose a size</p>
            </div>
            <button
              type="button"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
              aria-label="Close"
              @click="close"
            >
              <X :size="18" />
            </button>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto px-6">
            <!-- Sizes -->
            <div v-if="sizes.length" role="radiogroup" class="mt-1">
              <label
                v-for="s in sizes"
                :key="s.id"
                class="flex items-center gap-3 border-b border-slate-100 py-3.5 last:border-b-0"
                :class="s.inStock ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'"
              >
                <input v-model="sizeId" type="radio" :value="s.id" :disabled="!s.inStock" class="h-4 w-4 accent-[#EAB308]" />
                <span class="flex-1 text-sm font-medium" :class="s.id === sizeId ? 'text-[#141414]' : 'text-slate-600'">{{ s.name }}</span>
                <span v-if="!s.inStock" class="text-xs font-semibold text-slate-500">Out of stock</span>
                <span class="text-right text-sm">
                  <span v-if="s.price < s.base" class="mr-1.5 text-xs text-slate-400 line-through">Rs {{ fmt(s.base) }}</span>
                  <span class="font-semibold text-slate-700">Rs {{ fmt(s.price) }}</span>
                </span>
              </label>
            </div>

            <!-- Extras -->
            <template v-if="extras.length">
              <p class="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Add extras</p>
              <label
                v-for="e in extras"
                :key="e.id"
                class="flex cursor-pointer items-center gap-3 border-b border-slate-100 py-3.5 last:border-b-0"
              >
                <input v-model="extraIds" type="checkbox" :value="e.id" class="h-4 w-4 rounded accent-[#EAB308]" />
                <span class="flex-1 text-sm font-medium" :class="extraIds.includes(e.id) ? 'text-[#141414]' : 'text-slate-600'">{{ e.name }}</span>
                <span class="text-sm font-semibold text-slate-700">+ Rs {{ fmt(e.price) }}</span>
              </label>
            </template>
          </div>

          <!-- Quantity + add -->
          <div class="flex items-center gap-4 px-6 pb-6 pt-4">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="flex h-9 w-9 items-center justify-center rounded-full bg-[#141414] text-white transition hover:bg-black disabled:opacity-40"
                aria-label="Decrease quantity"
                :disabled="quantity <= 1"
                @click="quantity--"
              >
                <Minus :size="16" />
              </button>
              <span class="w-5 text-center text-base font-semibold text-[#141414]">{{ quantity }}</span>
              <button
                type="button"
                class="flex h-9 w-9 items-center justify-center rounded-full bg-[#141414] text-white transition hover:bg-black"
                aria-label="Increase quantity"
                @click="quantity++"
              >
                <Plus :size="16" />
              </button>
            </div>
            <button
              type="button"
              class="h-12 flex-1 rounded-2xl bg-gradient-to-b from-[#FCD34D] to-[#EAB308] text-base font-semibold text-[#141414] shadow-lg shadow-amber-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
              :disabled="adding || (sizes.length && !size) || !orderable"
              @click="add"
            >
              {{ adding ? "Adding…" : !orderable ? "Out of stock" : `Add to cart · Rs ${fmt(total)}` }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Minus, Plus, X } from "lucide-vue-next";
import { toast } from "vue3-toastify";
import { useCartStore } from "@/store/cartStore";
import { isInStock } from "@/lib/stock";

const props = defineProps({
  /** Raw product from the API (with sizes / extras), or null when closed. */
  product: { type: Object, default: null },
  /** Shop info for guest carts: { _id, name, delivery_fee, minimum_order } */
  shop: { type: Object, default: null },
});
const emit = defineEmits(["close", "added"]);
const cartStore = useCartStore();

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();

/** Same discount rule as the product page and the backend. */
const discounted = (price) => {
  const p = props.product;
  const d = Number(p?.discount) || 0;
  if (!d) return price;
  return Math.max(0, p.discount_type === "flat" ? price - d : price - (price * d) / 100);
};

const sizes = computed(() =>
  (props.product?.sizes || []).map((s, i) => {
    const base = Number(s.price || 0);
    return {
      id: String(s._id || `${s.name}-${i}`),
      name: String(s.name || ""),
      base,
      price: discounted(base),
      inStock: isInStock(s),
    };
  })
);
const extras = computed(() =>
  (props.product?.extras || [])
    .map((e, i) => ({ id: String(e._id || `${e.name}-${i}`), name: String(e.name || "").trim(), price: Number(e.price) }))
    .filter((e) => e.name && Number.isFinite(e.price) && e.price >= 0)
);

const sizeId = ref("");
const extraIds = ref([]);
const quantity = ref(1);
const adding = ref(false);

// Reset every time a product opens; first size pre-selected (like the screenshot).
watch(
  () => props.product,
  (p) => {
    if (!p) return;
    sizeId.value = (sizes.value.find((s) => s.inStock) || sizes.value[0])?.id || "";
    extraIds.value = [];
    quantity.value = 1;
  },
  { immediate: true }
);

const size = computed(() => sizes.value.find((s) => s.id === sizeId.value));
const chosenExtras = computed(() => extras.value.filter((e) => extraIds.value.includes(e.id)));
// POS stock: the chosen size, or the product itself when it has no sizes.
const orderable = computed(() => (size.value ? size.value.inStock : isInStock(props.product)));
const unit = computed(
  () =>
    (size.value ? size.value.price : discounted(Number(props.product?.price || 0))) +
    chosenExtras.value.reduce((s, e) => s + e.price, 0)
);
const total = computed(() => unit.value * quantity.value);

const close = () => !adding.value && emit("close");

const onKey = (e) => e.key === "Escape" && props.product && close();
window.addEventListener("keydown", onKey);
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

async function add() {
  const p = props.product;
  const id = String(p._id || p.id);
  adding.value = true;
  try {
    await cartStore.addItem({
      product_id: id,
      quantity: quantity.value,
      ...(size.value ? { variant: { id: size.value.id, name: size.value.name, price: size.value.price } } : {}),
      extras: chosenExtras.value.map(({ id: eid, name, price }) => ({ id: eid, name, price })),
      product: {
        id,
        title: p.title,
        price: p.price,
        final_price: p.final_price,
        image_url: p.image_url,
        business_id: props.shop || p.business_id,
      },
    });
    toast.success(`${p.title}${size.value ? ` (${size.value.name})` : ""} added to cart`);
    emit("added", id);
    emit("close");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Could not add to cart. Please try again.");
  } finally {
    adding.value = false;
  }
}
</script>

<style scoped>
.qa-enter-active,
.qa-leave-active { transition: opacity 0.2s ease; }
.qa-enter-active .qa-panel,
.qa-leave-active .qa-panel { transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1); }
.qa-enter-from,
.qa-leave-to { opacity: 0; }
.qa-enter-from .qa-panel,
.qa-leave-to .qa-panel { transform: translateY(24px); }
</style>
