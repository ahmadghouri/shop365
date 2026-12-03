<template>
  <div class="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
    <!-- Title -->
    <div class="mb-6 flex items-center gap-3">
      <button type="button" class="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-slate-900/[0.06]" aria-label="Back" @click="goBack">
        <svg class="h-5 w-5 text-slate-800" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div>
        <h1 class="text-2xl font-bold text-[#111827]">My profile</h1>
        <p class="text-sm text-slate-500">Your details, password and account</p>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="grid gap-6 lg:grid-cols-3">
      <div class="glass-card h-80 animate-pulse rounded-[28px]"></div>
      <div class="glass-card h-80 animate-pulse rounded-[28px] lg:col-span-2"></div>
    </div>

    <!-- Error -->
    <div v-else-if="isError" class="glass-card rounded-[28px] p-10 text-center">
      <p class="font-semibold text-[#111827]">Couldn't load your profile</p>
      <button type="button" class="mt-4 rounded-full bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white" @click="refetch()">Try again</button>
    </div>

    <div v-else class="grid gap-6 lg:grid-cols-3">
      <!-- ================= Left column ================= -->
      <aside class="space-y-6">
        <!-- Identity card -->
        <section class="glass-card rounded-[28px] p-6 text-center">
          <div class="relative mx-auto h-28 w-28">
            <div class="h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-gradient-to-b from-[#FCD34D] to-[#EAB308] shadow-sm">
              <img v-if="avatarUrl" :src="avatarUrl" alt="" class="h-full w-full object-cover" />
              <span v-else class="flex h-full w-full items-center justify-center text-4xl font-bold text-[#111827]">
                {{ initials }}
              </span>
            </div>
            <label
              class="absolute bottom-0 right-0 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#111827] text-[#FCD34D] transition hover:bg-black"
              title="Change photo"
            >
              <svg v-if="!uploadingAvatar" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
              </svg>
              <span v-else class="h-4 w-4 animate-spin rounded-full border-2 border-[#FCD34D] border-t-transparent"></span>
              <input type="file" accept="image/*" class="sr-only" :disabled="uploadingAvatar" @change="onAvatarChange" />
            </label>
          </div>

          <h2 class="mt-4 truncate text-xl font-bold text-[#111827]">{{ user.name || 'Your name' }}</h2>
          <p class="mt-0.5 text-sm text-slate-500">{{ user.phone_no }}</p>
          <p v-if="user.email" class="truncate text-sm text-slate-500">{{ user.email }}</p>
          <span v-if="memberSince" class="mt-3 inline-block rounded-full bg-white/70 px-3 py-1 text-xs text-slate-600">
            Member since {{ memberSince }}
          </span>

          <!-- Order stats (customers only) -->
          <div v-if="!isAdminProfile" class="mt-5 grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-white/60 py-3">
              <p class="text-2xl font-bold text-[#111827]">{{ orderStats.total }}</p>
              <p class="text-xs text-slate-500">Orders</p>
            </div>
            <div class="rounded-2xl bg-white/60 py-3">
              <p class="text-2xl font-bold text-[#111827]">{{ orderStats.active }}</p>
              <p class="text-xs text-slate-500">In progress</p>
            </div>
          </div>
        </section>

        <!-- Quick links (customers only) -->
        <nav v-if="!isAdminProfile" class="glass-card overflow-hidden rounded-[28px]">
          <router-link v-for="link in quickLinks" :key="link.to" :to="link.to" class="quick-link">
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF0B8] text-[#B77900]" v-html="link.icon"></span>
            <span class="flex-1 text-sm font-medium text-[#111827]">{{ link.label }}</span>
            <svg class="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4">
              <path stroke-linecap="round" stroke-linejoin="round" d="m9 6 6 6-6 6" />
            </svg>
          </router-link>
        </nav>

        <button
          type="button"
          class="flex w-full items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50/80 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100"
          @click="showLogout = true"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 17l5-5-5-5M20 12H9M12 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7" />
          </svg>
          Log out
        </button>
      </aside>

      <!-- ================= Right column ================= -->
      <div class="space-y-6 lg:col-span-2">
        <!-- Personal info -->
        <section class="glass-card rounded-[28px] p-6 sm:p-8">
          <h3 class="text-lg font-bold text-[#111827]">Personal info</h3>
          <p class="text-sm text-slate-500">Used for your orders and deliveries.</p>

          <form class="mt-6 grid gap-5 sm:grid-cols-2" novalidate @submit.prevent="saveProfile">
            <label class="block">
              <span class="field-label">Full name</span>
              <input v-model.trim="form.name" type="text" class="field" :class="{ 'field-error': errors.name }" placeholder="Your name" @input="errors.name = ''" />
              <span v-if="errors.name" class="mt-1 block text-xs text-red-600">{{ errors.name }}</span>
            </label>
            <label class="block">
              <span class="field-label">Phone number</span>
              <input :value="user.phone_no" type="text" class="field cursor-not-allowed opacity-70" readonly />
              <span class="mt-1 block text-xs text-slate-400">Your login — can't be changed here</span>
            </label>
            <label class="block sm:col-span-2">
              <span class="field-label">Email <span class="font-normal text-slate-400">(optional)</span></span>
              <input v-model.trim="form.email" type="email" class="field" :class="{ 'field-error': errors.email }" placeholder="you@example.com" @input="errors.email = ''" />
              <span v-if="errors.email" class="mt-1 block text-xs text-red-600">{{ errors.email }}</span>
            </label>
            <label class="block sm:col-span-2">
              <span class="field-label">Delivery address</span>
              <textarea v-model.trim="form.address" rows="3" class="field resize-none" :class="{ 'field-error': errors.address }" placeholder="House, street, area, city" @input="errors.address = ''"></textarea>
              <span v-if="errors.address" class="mt-1 block text-xs text-red-600">{{ errors.address }}</span>
            </label>

            <div class="flex items-center justify-end gap-3 sm:col-span-2">
              <button v-if="isDirty" type="button" class="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-900/[0.06]" @click="resetForm">
                Discard
              </button>
              <button type="submit" class="btn-primary" :disabled="!isDirty || updateMutation.isPending.value">
                {{ updateMutation.isPending.value ? 'Saving…' : 'Save changes' }}
              </button>
            </div>
          </form>
        </section>

        <!-- Change password -->
        <section class="glass-card rounded-[28px] p-6 sm:p-8">
          <h3 class="text-lg font-bold text-[#111827]">Change password</h3>
          <p class="text-sm text-slate-500">At least 6 characters.</p>

          <form class="mt-6 grid gap-5 sm:grid-cols-3" novalidate @submit.prevent="changePassword">
            <label class="block">
              <span class="field-label">Current password</span>
              <input v-model="pw.current" :type="showPw ? 'text' : 'password'" class="field" autocomplete="current-password" @input="pwError = ''" />
            </label>
            <label class="block">
              <span class="field-label">New password</span>
              <input v-model="pw.next" :type="showPw ? 'text' : 'password'" class="field" autocomplete="new-password" @input="pwError = ''" />
            </label>
            <label class="block">
              <span class="field-label">Confirm new password</span>
              <input v-model="pw.confirm" :type="showPw ? 'text' : 'password'" class="field" autocomplete="new-password" @input="pwError = ''" />
            </label>

            <div class="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
              <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input v-model="showPw" type="checkbox" class="h-4 w-4 accent-[#EAB308]" />
                Show passwords
              </label>
              <div class="flex items-center gap-3">
                <span v-if="pwError" class="text-sm text-red-600">{{ pwError }}</span>
                <button type="submit" class="btn-dark" :disabled="passwordMutation.isPending.value">
                  {{ passwordMutation.isPending.value ? 'Updating…' : 'Update password' }}
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>

    <!-- Logout confirm -->
    <Teleport to="body">
      <div v-if="showLogout" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" @click.self="showLogout = false">
        <div class="w-full max-w-sm rounded-[20px] bg-white p-6 text-center shadow-xl">
          <p class="text-lg font-bold text-[#111827]">Log out?</p>
          <p class="mt-1 text-sm text-slate-500">You'll need your phone number and password to log in again.</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" @click="showLogout = false">Cancel</button>
            <button type="button" class="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700" @click="logoutButton">Log out</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useQuery, useMutation, useQueryClient } from "@tanstack/vue-query";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { authApi } from "@/api/modules/auth.api";
import { userApi } from "@/api/modules/user.api";
import { orderApi } from "@/api/modules/order.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useAuthStore } from "../stores/authStore";

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const queryClient = useQueryClient();

// Same component serves /home/profile and /admin/profile
const isAdminProfile = computed(() => route.name === "AdminProfile");

// ---- Profile ----
const { data: profile, isLoading, isError, refetch } = useQuery({
  queryKey: QUERY_KEYS.PROFILE,
  queryFn: () => authApi.profile().then((r) => r.data.data),
});

const user = computed(() => profile.value?.user || {});
const userId = computed(() => user.value.id || user.value._id);
const savedAddress = computed(() => user.value.address || profile.value?.household?.address || "");
const avatarUrl = computed(() => user.value.image || "");
const initials = computed(() =>
  String(user.value.name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
);
const memberSince = computed(() => {
  const d = user.value.createdAt || user.value.created_at;
  return d ? new Date(d).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "";
});

// ---- Orders summary (customers) ----
const { data: orders } = useQuery({
  queryKey: QUERY_KEYS.ORDERS,
  queryFn: () => orderApi.getAll().then((r) => r.data.data || r.data || []),
  enabled: computed(() => !isAdminProfile.value),
});
const orderStats = computed(() => {
  const list = Array.isArray(orders.value) ? orders.value : [];
  const active = list.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;
  return { total: list.length, active };
});

const icon = (d) => `<svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
const quickLinks = [
  { to: "/home/orders", label: "My orders", icon: icon("M9 5h6M9 9h6M9 13h4M6 3h12a1 1 0 0 1 1 1v16l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1z") },
  { to: "/home/cart", label: "Cart", icon: icon("M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2") },
];

// ---- Personal info form ----
const form = reactive({ name: "", email: "", address: "" });
const errors = reactive({ name: "", email: "", address: "" });

const resetForm = () => {
  form.name = user.value.name || "";
  form.email = user.value.email || "";
  form.address = savedAddress.value;
  errors.name = errors.email = errors.address = "";
};
watch(profile, resetForm, { immediate: true });

const isDirty = computed(
  () =>
    form.name !== (user.value.name || "") ||
    form.email !== (user.value.email || "") ||
    form.address !== savedAddress.value
);

const updateMutation = useMutation({
  mutationFn: (data) => userApi.update(userId.value, data),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });
    toast.success("Profile saved");
  },
  onError: (err) => toast.error(err?.response?.data?.message || "Couldn't save your profile"),
});

const saveProfile = () => {
  errors.name = form.name.length < 2 ? "Enter your name" : "";
  errors.email = form.email && !/^\S+@\S+\.\S+$/.test(form.email) ? "Enter a valid email" : "";
  errors.address = form.address && form.address.length < 8 ? "Enter a complete address" : "";
  if (errors.name || errors.email || errors.address) return;

  const payload = { name: form.name };
  if (form.email !== (user.value.email || "")) payload.email = form.email;
  if (form.address !== savedAddress.value) payload.address = form.address;
  updateMutation.mutate(payload);
};

// ---- Avatar ----
const uploadingAvatar = ref(false);
const onAvatarChange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
  if (file.size > 2 * 1024 * 1024) return toast.error("Photo must be smaller than 2MB");
  uploadingAvatar.value = true;
  try {
    const fd = new FormData();
    fd.append("image", file);
    await userApi.uploadAvatar(userId.value, fd);
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });
    toast.success("Photo updated");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Couldn't update your photo");
  } finally {
    uploadingAvatar.value = false;
  }
};

// ---- Change password ----
const pw = reactive({ current: "", next: "", confirm: "" });
const showPw = ref(false);
const pwError = ref("");

const passwordMutation = useMutation({
  mutationFn: () => authApi.changePassword({ current_password: pw.current, password: pw.next }),
  onSuccess: () => {
    pw.current = pw.next = pw.confirm = "";
    toast.success("Password updated");
  },
  onError: (err) => {
    pwError.value = err?.response?.data?.message || "Couldn't update your password";
  },
});

const changePassword = () => {
  if (!pw.current) return (pwError.value = "Enter your current password");
  if (pw.next.length < 6) return (pwError.value = "New password must be at least 6 characters");
  if (pw.next !== pw.confirm) return (pwError.value = "New passwords don't match");
  if (pw.next === pw.current) return (pwError.value = "Choose a different password");
  passwordMutation.mutate();
};

// ---- Logout ----
const showLogout = ref(false);
const logoutButton = () => {
  authStore.logout();
  router.push(isAdminProfile.value ? "/admin/login" : "/login");
};

const goBack = () => router.back();
</script>

<style scoped>
.glass-card {
  border: 1.5px solid #fff;
  background: rgba(255, 255, 255, 0.45);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}
.field-label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.field {
  width: 100%;
  border-radius: 16px;
  border: 1.5px solid rgba(15, 23, 42, 0.1);
  background: #fff;
  padding: 12px 16px;
  font-size: 15px;
  color: #0f172a;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.field:focus {
  border-color: #eab308;
  box-shadow: 0 0 0 3px rgba(234, 179, 8, 0.2);
}
.field-error {
  border-color: #fca5a5;
}
.btn-primary {
  border-radius: 9999px;
  background: linear-gradient(180deg, #fcd34d 0%, #eab308 100%);
  padding: 10px 22px;
  font-size: 14px;
  font-weight: 700;
  color: #111827;
  transition: filter 0.15s ease, opacity 0.15s ease;
}
.btn-primary:hover:not(:disabled) {
  filter: brightness(1.04);
}
.btn-primary:disabled,
.btn-dark:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.btn-dark {
  border-radius: 9999px;
  background: #111827;
  padding: 10px 22px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
}
.btn-dark:hover:not(:disabled) {
  background: #000;
}
.quick-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  transition: background-color 0.15s ease;
}
.quick-link + .quick-link {
  border-top: 1px solid rgba(255, 255, 255, 0.9);
}
.quick-link:hover {
  background: rgba(255, 255, 255, 0.5);
}
</style>
