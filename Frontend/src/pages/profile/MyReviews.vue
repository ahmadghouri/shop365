<template>
  <!-- Copy of the mobile app's MyReviewsPage -->
  <ProfileShell>
    <div v-if="isLoading" class="flex flex-1 items-center justify-center py-16">
      <span class="h-9 w-9 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
    </div>

    <div v-else-if="isError" class="flex flex-col items-center py-16">
      <p class="text-center text-slate-500">Could not load your reviews.</p>
      <button type="button" class="mt-4 rounded-full bg-amber-50 px-6 py-3 font-semibold text-amber-700" @click="refetch()">Retry</button>
    </div>

    <div v-else-if="!reviews.length" class="flex flex-col items-center py-16 text-center">
      <span class="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
        <Star :size="32" color="#b77900" />
      </span>
      <p class="mt-4 text-lg font-bold text-slate-900">No reviews yet</p>
      <p class="mt-1 text-sm text-slate-500">Rate your delivered orders and riders — they'll show up here.</p>
    </div>

    <template v-else>
      <router-link
        v-for="r in reviews"
        :key="r._id"
        to="/home/orders"
        class="mb-3 block overflow-hidden rounded-3xl border-[1.5px] border-white bg-white/50 backdrop-blur-xl transition hover:-translate-y-px"
      >
        <!-- Header -->
        <div class="flex items-center p-4 pb-3">
          <span
            class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl"
            :class="r.target_image ? 'bg-slate-100' : r.type === 'rider' ? 'bg-purple-100' : 'bg-amber-100'"
          >
            <img v-if="r.target_image" :src="r.target_image" alt="" class="h-12 w-12 object-cover" />
            <Bike v-else-if="r.type === 'rider'" :size="20" color="#7c3aed" />
            <Store v-else :size="20" color="#b77900" />
          </span>
          <div class="ml-3 min-w-0 flex-1">
            <p class="truncate text-[15px] font-bold text-slate-900">{{ r.target_name }}</p>
            <div class="mt-1 flex items-center">
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                :class="r.type === 'rider' ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-700'"
              >{{ r.type === 'rider' ? 'Rider' : 'Order' }}</span>
              <span class="mx-2 h-1 w-1 rounded-full bg-slate-300"></span>
              <span class="truncate text-[11px] text-slate-400">{{ formatDate(r.createdAt) }}</span>
            </div>
          </div>
          <span class="ml-2 flex shrink-0 items-center rounded-full bg-white/80 px-2.5 py-1">
            <Star :size="14" color="#EAB308" fill="#EAB308" />
            <span class="ml-1 text-sm font-bold text-slate-900">{{ Number(r.rating || 0).toFixed(1) }}</span>
          </span>
        </div>

        <!-- Stars + comment + product -->
        <div class="flex px-4">
          <div class="flex-1 pr-3">
            <div class="flex gap-px">
              <Star v-for="n in 5" :key="n" :size="16" color="#EAB308" :fill="n <= r.rating ? '#EAB308' : 'transparent'" />
            </div>
            <p v-if="r.comments" class="mt-2 text-sm leading-5 text-slate-700">{{ r.comments }}</p>
            <p v-else class="mt-2 text-sm italic text-slate-400">No comment added.</p>
          </div>
          <img v-if="r.product_image" :src="r.product_image" alt="" class="h-16 w-16 shrink-0 rounded-2xl bg-slate-100 object-cover" />
        </div>

        <!-- Reply -->
        <div v-if="r.reply" class="mx-4 mt-3 rounded-2xl border-l-4 border-amber-300 bg-amber-50/70 p-3">
          <p class="text-[11px] font-semibold text-amber-700">Reply from vendor</p>
          <p class="mt-0.5 text-sm leading-5 text-slate-700">{{ r.reply }}</p>
        </div>

        <!-- Footer -->
        <div class="mt-3 flex items-center justify-between border-t border-white/60 px-4 py-2.5">
          <span class="truncate text-[11px] text-slate-400">Order #{{ String(r.order_id || '').slice(-6).toUpperCase() }}</span>
          <span class="ml-2 flex shrink-0 items-center text-[11px] font-semibold text-amber-700">
            View order <ChevronRight :size="14" color="#b77900" />
          </span>
        </div>
      </router-link>
    </template>
  </ProfileShell>
</template>

<script setup>
import { computed } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { Bike, ChevronRight, Star, Store } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { accountApi } from "@/api/modules/account.api";

const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["account", "reviews"], queryFn: accountApi.myReviews });
const reviews = computed(() => (Array.isArray(data.value) ? data.value : []));

const formatDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
};
</script>
