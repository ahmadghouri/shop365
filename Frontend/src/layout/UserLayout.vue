<template>
  <div class="relative min-h-screen flex flex-col bg-gradient-to-b from-[#FFF3C4] via-[#FFF9E6] to-white">
    <NavBar class="sticky overflow-hidden top-0 z-50" />

    <div class="flex-grow">
      <router-view />
    </div>

    <Footer class="hidden lg:block w-full" />
  </div>
</template>

<script setup>
import NavBar from "../components/NavBar.vue";
import Footer from "../components/Footer.vue";
</script>

<style scoped></style>
