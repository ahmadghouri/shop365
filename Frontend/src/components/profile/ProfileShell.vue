<template>
  <!-- Page frame for the customer pages: centred column, no header bar -->
  <div class="mx-auto flex min-h-[calc(100vh-72px)] w-full flex-col px-5 pb-10 pt-4 lg:pt-8" :class="wide ? 'max-w-5xl' : 'max-w-xl'">
    <div class="flex flex-1 flex-col"><slot /></div>
  </div>
</template>

<script setup>
defineProps({
  wide: { type: Boolean, default: false },
});
</script>
