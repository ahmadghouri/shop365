<template>
  <main class="min-h-screen bg-slate-100 px-4 py-8 flex justify-center sm:items-center">
    <div class="w-full max-w-md">
      <div class="rounded-3xl bg-gradient-to-b from-[#1F2B3D] to-[#2E3F5A] px-6 py-8 text-center text-white">
        <img src="/Appicon.png" alt="Shop365" class="mx-auto h-20 w-20 rounded-2xl" />

        <div v-if="isLoading" class="mt-6 flex h-24 items-center justify-center" role="status">
          <span class="h-8 w-8 animate-spin rounded-full border-4 border-white/20 border-t-yellow-400" />
          <span class="sr-only">Loading your invite</span>
        </div>
        <template v-else>
          <h1 class="mt-5 text-2xl font-bold">{{ title }}</h1>
          <p class="mt-2 text-slate-200">{{ subtitle }}</p>
        </template>
      </div>

      <section v-if="showCode" class="mt-4 rounded-3xl bg-white p-5 text-center shadow-sm">
        <h2 class="text-sm font-medium text-slate-600">Your invite code</h2>
        <p class="mt-1 select-all text-3xl font-extrabold tracking-widest text-slate-900">{{ code }}</p>
        <button
          type="button"
          class="mt-3 rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          @click="copyCode"
        >
          <span aria-live="polite">{{ copyLabel }}</span>
        </button>
      </section>

      <section class="mt-4 rounded-3xl bg-white p-5 shadow-sm">
        <p v-if="isApple" class="text-center text-slate-700">
          The Shop365 app is only for Android right now. Open this link on an Android phone to install it.
        </p>
        <template v-else>
          <a :href="APP_DOWNLOAD_URL" class="acc-grad w-full py-4 text-lg">
            Download the app
          </a>
          <p class="mt-2 text-center text-sm text-slate-600">For Android phones</p>

          <p v-if="isInAppBrowser" class="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
            Download not starting? Tap the menu (⋮ or …) at the top, choose
            <strong>Open in browser</strong>, then download again.
          </p>

          <ol class="mt-5 space-y-3 text-slate-700">
            <li v-for="(step, index) in steps" :key="step" class="flex gap-3">
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1F2B3D] text-sm font-bold text-white"
                aria-hidden="true"
              >
                {{ index + 1 }}
              </span>
              <span class="pt-0.5">{{ step }}</span>
            </li>
          </ol>
        </template>
      </section>
    </div>
  </main>
</template>

<script setup>
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { useQuery } from "@tanstack/vue-query";
import { referralApi } from "@/api/modules/referral.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { APP_DOWNLOAD_URL } from "@/config/api";

const route = useRoute();
const code = computed(() => String(route.params.code).trim().toUpperCase());

const { data: invite, isLoading, isError } = useQuery({
  queryKey: computed(() => QUERY_KEYS.REFERRAL_CHECK(code.value)),
  queryFn: () => referralApi.check(code.value).then((response) => response.data.data),
  retry: 1,
});

const isValid = computed(() => invite.value?.valid === true);
// If the check itself failed, the code may still be fine: show it, without promising an amount.
const showCode = computed(
  () => isValid.value || (isError.value && /^[A-Z]{1,6}\d{4,6}$/.test(code.value))
);

const title = computed(() => {
  if (!isValid.value) return "Welcome to Shop365";
  const friend = invite.value.invited_by || "Your friend";
  return invite.value.friend_amount > 0
    ? `${friend} sent you Rs ${invite.value.friend_amount} off`
    : `${friend} invited you to Shop365`;
});

const subtitle = computed(() => {
  if (isValid.value && invite.value.friend_amount > 0) {
    return invite.value.min_order_amount > 0
      ? `For new customers, on an order of Rs ${invite.value.min_order_amount} or more.`
      : "For new customers.";
  }
  if (isValid.value || showCode.value) {
    return "Order from your local shops and get it delivered to your door.";
  }
  return "This invite code is not active, but you can still get the app and order from your local shops.";
});

const steps = computed(() => [
  "Download the file and open it. If your phone asks, allow installing from this source.",
  showCode.value
    ? `Create your account and enter the code ${code.value}.`
    : "Create your account.",
  isValid.value && invite.value.friend_amount > 0
    ? "Choose your voucher at checkout."
    : "Order from your local shops.",
]);

const userAgent = navigator.userAgent;
const isApple = /iPhone|iPad|iPod/i.test(userAgent);
// Facebook, Messenger and Instagram open links inside their own app, where downloads often don't start.
const isInAppBrowser = /FBAN|FBAV|FB_IAB|Instagram/i.test(userAgent);

const copyLabel = ref("Copy code");
const copyCode = async () => {
  try {
    await navigator.clipboard.writeText(code.value);
    copyLabel.value = "Copied";
  } catch {
    copyLabel.value = "Press and hold the code to copy";
  }
};
</script>
