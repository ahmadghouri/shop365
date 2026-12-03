<template>
  <!-- Copy of the mobile app's SecurityPage -->
  <ProfileShell>
    <h2 class="mb-1 text-2xl font-bold text-slate-950">Account login activity</h2>
    <p class="mb-5 text-base text-slate-500">You are currently logged in on these devices:</p>

    <div v-if="isLoading" class="flex justify-center py-6">
      <span class="h-7 w-7 animate-spin rounded-full border-[3px] border-[#EAB308] border-t-transparent"></span>
    </div>

    <div v-else-if="!active.length" class="glass-card rounded-3xl p-5 text-center text-slate-500">No login activity found.</div>

    <template v-else>
      <!-- Current device -->
      <div v-if="current" class="glass-card mb-6 rounded-3xl p-5">
        <div class="flex items-center">
          <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50">
            <component :is="deviceIcon(current)" :size="23" color="#b77900" />
          </span>
          <div class="ml-3 min-w-0 flex-1">
            <p class="truncate text-base font-bold text-slate-950">{{ deviceName(current) }}</p>
            <p class="mt-1 text-sm font-semibold text-emerald-600">This device</p>
          </div>
        </div>
        <p class="mt-4 text-base font-semibold text-slate-800">{{ place(current) }}</p>
        <p class="mt-1 text-sm text-slate-500">Last login: {{ fullTime(current.logged_in_at) }}</p>
      </div>

      <!-- Other devices -->
      <template v-if="others.length">
        <h3 class="mb-3 text-lg font-bold text-slate-950">Logins on other devices</h3>
        <div class="glass-card mb-6 overflow-hidden rounded-3xl">
          <button
            v-for="(s, i) in others"
            :key="s._id"
            type="button"
            class="flex w-full items-center px-4 py-4 text-left transition hover:bg-white/40"
            :class="i < others.length - 1 ? 'border-b border-slate-100' : ''"
            @click="selected = s"
          >
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50">
              <component :is="deviceIcon(s)" :size="21" color="#b77900" />
            </span>
            <span class="ml-3 min-w-0 flex-1">
              <span class="block truncate text-base font-semibold text-slate-950">{{ deviceName(s) }}</span>
              <span class="mt-1 block truncate text-sm text-slate-500">{{ place(s) }} · {{ relTime(s.logged_in_at) }}</span>
            </span>
            <ChevronRight :size="20" color="#94a3b8" class="shrink-0" />
          </button>
        </div>

        <button type="button" class="mb-4 py-3 text-center text-base font-semibold text-red-600 hover:text-red-700" @click="confirmAll = true">
          Log out all other devices
        </button>
      </template>
    </template>

    <!-- One device -->
    <Teleport to="body">
      <div v-if="selected" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6" @click.self="selected = null">
        <div class="w-full max-w-md rounded-[20px] bg-white p-6">
          <div class="flex items-center">
            <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50">
              <component :is="deviceIcon(selected)" :size="23" color="#b77900" />
            </span>
            <div class="ml-3 min-w-0">
              <p class="truncate text-lg font-bold text-slate-950">{{ deviceName(selected) }}</p>
              <p class="text-sm text-slate-500">{{ place(selected) }}</p>
            </div>
          </div>
          <p class="mt-4 text-sm text-slate-500">Logged in: {{ fullTime(selected.logged_in_at) }}</p>
          <p v-if="selected.ip_address" class="mt-1 text-sm text-slate-500">IP address: {{ selected.ip_address }}</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50" @click="selected = null">Close</button>
            <button type="button" class="flex-1 rounded-full bg-red-500 py-3 font-semibold text-white hover:bg-red-600" :disabled="busy" @click="logoutOne">Log out</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- All other devices -->
    <Teleport to="body">
      <div v-if="confirmAll" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6" @click.self="confirmAll = false">
        <div class="w-full max-w-md rounded-[20px] bg-white p-6">
          <p class="text-2xl font-bold text-slate-900">Log out other devices?</p>
          <p class="mt-2 text-base leading-6 text-slate-500">Every device except this one will be logged out.</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50" @click="confirmAll = false">Cancel</button>
            <button type="button" class="flex-1 rounded-full bg-red-500 py-3 font-semibold text-white hover:bg-red-600" :disabled="busy" @click="logoutAll">Log out</button>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { ChevronRight, Globe2, Smartphone } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { accountApi } from "@/api/modules/account.api";

const KEY = ["account", "sessions"];
const queryClient = useQueryClient();
const { data, isLoading } = useQuery({ queryKey: KEY, queryFn: accountApi.sessions });

const currentId = computed(() => data.value?.current_session_id || "");
const active = computed(() => (data.value?.sessions || []).filter((s) => s.is_active !== false && !s.logged_out_at));
const current = computed(() => active.value.find((s) => s._id === currentId.value));
const others = computed(() => active.value.filter((s) => s._id !== currentId.value));

const deviceIcon = (s) => (s.platform === "web" ? Globe2 : Smartphone);
const deviceName = (s) => {
  if (s.device) return s.device;
  const ua = s.user_agent || "";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : "";
  return [browser, os].filter(Boolean).join(" on ") || `${s.platform || "Unknown"} device`;
};
const place = (s) => s.geo?.city || s.ip_address || "Unknown location";
const fullTime = (d) =>
  d ? new Date(d).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
const relTime = (d) => {
  if (!d) return "";
  const m = Math.max(0, (Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${Math.floor(m)}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
};

const selected = ref(null);
const confirmAll = ref(false);
const busy = ref(false);
const run = async (fn, okMsg) => {
  busy.value = true;
  try {
    await fn();
    await queryClient.invalidateQueries({ queryKey: KEY });
    toast.success(okMsg);
    selected.value = null;
    confirmAll.value = false;
  } catch (e) {
    toast.error(e?.response?.data?.message || "Something went wrong. Please try again.");
  } finally {
    busy.value = false;
  }
};
const logoutOne = () => run(() => accountApi.logoutSession(selected.value._id), "Device logged out");
// Backend revokes every session except the current one
const logoutAll = () => run(() => accountApi.logoutAllSessions(), "Other devices logged out");
</script>
