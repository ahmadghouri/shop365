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
      <ShapeImage :src="image" :label="name" />
      <span v-if="discountLabel" class="absolute left-2.5 top-2.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
        {{ discountLabel }}
      </span>
      <button
        v-if="addable"
        type="button"
        class="notch-btn transition hover:brightness-105 active:scale-95 disabled:opacity-60"
        :aria-label="`Add ${name} to cart`"
        :disabled="busy"
        @click.stop="$emit('add', $event)"
      >
        <Check v-if="added" class="h-4 w-4 text-[#111827]" :stroke-width="3" />
        <Plus v-else class="h-4 w-4 text-[#111827]" :stroke-width="2.6" />
      </button>
      <span v-else class="notch-btn">
        <Plus class="h-4 w-4 text-[#111827]" :stroke-width="2.6" />
      </span>
    </div>
    <div class="px-2 pb-2 pt-2">
      <p class="truncate text-sm font-medium text-[#111827]">{{ name }}</p>
      <p class="mt-0.5 truncate text-[11px] font-light text-slate-400">{{ store }}</p>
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
import { Check, Plus } from "lucide-vue-next";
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
});
defineEmits(["open", "add"]);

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
</style>
