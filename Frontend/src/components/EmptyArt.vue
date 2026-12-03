<template>
  <!-- Animated empty-state illustration (same as the mobile AnimatedEmptyArt) -->
  <div class="empty-art relative flex h-[196px] w-[196px] items-center justify-center">
    <span class="ring-outer absolute inset-0 rounded-full border-[1.5px] border-white bg-white/40"></span>
    <span class="ring-mid absolute h-[140px] w-[140px] rounded-full bg-amber-100/80"></span>
    <span class="ping absolute h-[88px] w-[88px] rounded-full bg-[#FCD34D]"></span>

    <span class="orbit absolute inset-0">
      <span class="absolute right-5 top-6 h-3 w-3 rounded-full bg-[#EAB308]"></span>
      <span class="absolute bottom-8 left-4 h-2 w-2 rounded-full bg-slate-900/70"></span>
    </span>
    <span class="orbit-rev absolute inset-0">
      <span class="absolute left-8 top-10 h-1.5 w-1.5 rounded-full bg-amber-400"></span>
      <span class="absolute bottom-5 right-10 h-2.5 w-2.5 rounded-full border-2 border-amber-300 bg-white"></span>
    </span>

    <span class="core relative flex h-[88px] w-[88px] items-center justify-center rounded-full bg-gradient-to-b from-[#FCD34D] to-[#EAB308] shadow-lg shadow-amber-300/40">
      <component :is="icon" class="core-icon" :size="38" color="#171717" :stroke-width="1.8" />
    </span>
  </div>
</template>

<script setup>
defineProps({
  /** lucide-vue-next icon component */
  icon: { type: [Object, Function], required: true },
});
</script>

<style scoped>
.empty-art {
  animation: pop-in 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.ring-outer {
  animation: breathe 3.2s ease-in-out infinite;
}
.ring-mid {
  animation: breathe 3.2s ease-in-out 0.4s infinite;
}
.ping {
  animation: ping-out 2.4s cubic-bezier(0, 0, 0.2, 1) infinite;
}
.orbit {
  animation: spin 14s linear infinite;
}
.orbit-rev {
  animation: spin 20s linear infinite reverse;
}
.core {
  animation: float 3s ease-in-out infinite;
}
.core-icon {
  transform-origin: 50% 20%;
  animation: wiggle 3s ease-in-out infinite;
}

@keyframes pop-in {
  from { opacity: 0; transform: scale(0.7); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}
@keyframes ping-out {
  0% { transform: scale(1); opacity: 0.55; }
  80%, 100% { transform: scale(2); opacity: 0; }
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-7px); }
}
@keyframes wiggle {
  0%, 60%, 100% { transform: rotate(0); }
  68% { transform: rotate(-12deg); }
  76% { transform: rotate(10deg); }
  84% { transform: rotate(-6deg); }
  92% { transform: rotate(3deg); }
}

@media (prefers-reduced-motion: reduce) {
  .empty-art, .ring-outer, .ring-mid, .ping, .orbit, .orbit-rev, .core, .core-icon {
    animation: none;
  }
  .ping { display: none; }
}
</style>
