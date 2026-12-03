<template>
  <!-- Same cut-corner product image as the mobile app (ProductShapeImage):
       rounded card with a circular notch bottom-right for the action button. -->
  <svg viewBox="0 0 175 129" preserveAspectRatio="xMidYMid meet" class="block h-full w-full">
    <defs>
      <mask :id="maskId" x="0" y="0" width="175" height="129" maskUnits="userSpaceOnUse">
        <path :d="SHAPE_PATH" fill="#fff" />
        <circle cx="155" cy="109" r="37" fill="#000" />
      </mask>
    </defs>
    <g :mask="`url(#${maskId})`">
      <rect x="0" y="0" width="175" height="129" :fill="showImage ? '#E5E7EB' : '#FFF0B8'" :fill-opacity="showImage ? 0.5 : 1" />
      <image
        v-if="showImage"
        :href="src"
        x="0"
        y="0"
        width="175"
        height="129"
        :preserveAspectRatio="cover ? 'xMidYMid slice' : 'xMidYMid meet'"
        @error="failed = true"
      />
      <!-- No picture (or it failed to load): first letter of the name -->
      <text
        v-else-if="label"
        x="78"
        y="64"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="44"
        font-weight="700"
        fill="#B77900"
      >{{ label.trim().charAt(0).toUpperCase() }}</text>
    </g>
  </svg>
</template>

<script setup>
import { computed, ref, watch } from "vue";

const props = defineProps({
  src: { type: String, default: "" },
  /** Name used for the letter fallback when there is no picture. */
  label: { type: String, default: "" },
  /** Fill the shape (shop photos) instead of fitting (product cut-outs). */
  cover: { type: Boolean, default: false },
});

const SHAPE_PATH =
  "M175 69.8106C175 76.9772 164.816 81.8048 157.681 81.1267C156.799 81.0429 155.904 81 155 81C139.536 81 127 93.536 127 109C127 109.904 127.043 110.799 127.127 111.681C127.805 118.815 122.978 129 115.811 129H8C3.58172 129 0 125.418 0 121V8C0 3.58173 3.58172 0 8 0H167C171.418 0 175 3.58172 175 8V69.8106Z";

const maskId = `shape-${Math.random().toString(36).slice(2, 10)}`;
const failed = ref(false);
watch(() => props.src, () => (failed.value = false));
const showImage = computed(() => !!props.src && !failed.value);
</script>
