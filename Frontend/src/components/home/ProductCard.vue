<template>
  <!-- The home page "Top Selling" card (mobile ProductCard): cut-corner picture with
       the round + in the notch, name, shop, price. Shared so every product grid matches. -->
  <div
    class="product-card cursor-pointer rounded-xl transition hover:bg-white/60"
    role="link"
    tabindex="0"
    @click="$emit('open')"
    @keydown.enter="$emit('open')"
  >
    <div class="relative aspect-[175/129] p-1.5">
      <div class="h-full w-full transition" :class="{ 'opacity-50 grayscale': closed }">
        <ShapeImage :src="image" :label="name" />
      </div>
      <div v-if="closed" class="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span class="-rotate-[8deg] rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold tracking-wider text-white shadow-md shadow-red-900/30">
          SHOP CLOSED
        </span>
      </div>
      <div class="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
        <span v-if="discountLabel" class="rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-semibold text-white" :class="{ 'opacity-60': closed }">
          {{ discountLabel }}
        </span>
      </div>
      <span v-if="soldOut" class="absolute right-2.5 top-2.5 rounded-full bg-slate-800/80 px-1.5 py-0.5 text-[9px] font-semibold text-white">
        Out of stock
      </span>
      <button
        v-if="closed"
        type="button"
        class="notch-btn notch-closed transition active:scale-95"
        :aria-label="`${name}: shop is closed`"
        :title="closed"
        @click.stop="$emit('closed')"
      >
        <Clock class="h-3.5 w-3.5 text-slate-500" :stroke-width="2.4" />
      </button>
      <button
        v-else-if="addable && !soldOut"
        type="button"
        class="notch-btn transition hover:brightness-105 active:scale-95 disabled:opacity-60"
        :aria-label="`Add ${name} to cart`"
        :disabled="busy"
        @click.stop="$emit('add', $event)"
      >
        <Check v-if="added" class="h-4 w-4 text-[#111827]" :stroke-width="3" />
        <Plus v-else class="h-4 w-4 text-[#111827]" :stroke-width="2.6" />
      </button>
      <span v-else class="notch-btn" :class="{ 'opacity-40': soldOut }">
        <Plus class="h-4 w-4 text-[#111827]" :stroke-width="2.6" />
      </span>
    </div>
    <div class="px-2 pb-2 pt-2">
      <p class="truncate text-sm font-medium text-[#111827]">{{ name }}</p>
      <p class="mt-0.5 truncate text-[11px] font-light text-slate-400">{{ store }}</p>
      <span v-if="closed" class="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
        <Clock class="h-2.5 w-2.5 shrink-0" :stroke-width="2.6" /><span class="truncate">{{ closed }}</span>
      </span>
      <div class="mt-1.5 text-right">
        <p v-if="originalPrice" class="text-[10px] text-slate-400 line-through">Rs {{ fmt(originalPrice) }}</p>
        <p class="text-base font-semibold text-slate-800">
          <span v-if="from" class="text-[11px] font-normal text-slate-400">from </span>Rs {{ fmt(price) }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { Check, Clock, Plus } from "lucide-vue-next";
import ShapeImage from "./ShapeImage.vue";

const props = defineProps({
  name: { type: String, default: "" },
  /** Small grey line under the name (shop name, or sizes on a shop page). */
  store: { type: String, default: "" },
  image: { type: String, default: "" },
  price: { type: Number, default: 0 },
  originalPrice: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  discountType: { type: String, default: "percentage" },
  /** Show "from" before the price (product has several sizes). */
  from: { type: Boolean, default: false },
  /** Make the notch + a real add-to-cart button (emits `add`). */
  addable: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  added: { type: Boolean, default: false },
  /** Out of POS stock: shows "Out of stock" and no add button. */
  soldOut: { type: Boolean, default: false },
  /** Shop can't take orders now: the short reason, e.g. "Opens 9:00 AM". Card shows "Closed". */
  closed: { type: String, default: "" },
});
defineEmits(["open", "add", "closed"]);

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();
const discountLabel = computed(() =>
  props.discount > 0 ? (props.discountType === "flat" ? `Rs ${fmt(props.discount)} OFF` : `${props.discount}% OFF`) : ""
);
</script>

<style scoped>
.product-card {
  border: 1.5px solid #fff;
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}
/* round + sitting in the picture's notch (same maths as the home page) */
.notch-btn {
  position: absolute;
  left: calc(6px + (100% - 12px) * 0.8857);
  top: calc(6px + (100% - 12px) * 0.845);
  width: calc((100% - 12px) * 0.274);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #fcd34d 0%, #eab308 100%);
}
.notch-closed {
  background: #e2e8f0;
}
</style>
