<template>
  <!-- Copy of the mobile app's EditProfilePage -->
  <ProfileShell>
    <div class="flex flex-1 flex-col">
      <div class="flex justify-center pb-5 pt-2">
        <label class="relative cursor-pointer" title="Change photo">
          <div class="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-slate-200">
            <img v-if="user.image" :src="user.image" alt="" class="h-full w-full object-cover" />
            <span v-else class="text-3xl font-bold text-slate-500">{{ (form.name || 'U').slice(0, 1).toUpperCase() }}</span>
          </div>
          <span class="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-amber-400">
            <span v-if="uploading" class="text-xs font-bold">…</span>
            <Camera v-else :size="15" color="#171717" />
          </span>
          <input type="file" accept="image/*" class="sr-only" :disabled="uploading" @change="onAvatarChange" />
        </label>
      </div>

      <label class="block">
        <span class="acc-label">Full Name</span>
        <input v-model="form.name" type="text" class="acc-field" placeholder="Enter your name" />
      </label>

      <label class="mt-4 block">
        <span class="acc-label">Email</span>
        <input v-model="form.email" type="email" class="acc-field" placeholder="Enter your email" autocapitalize="none" />
      </label>

      <div class="mt-4">
        <span class="acc-label">Phone Number</span>
        <div class="flex items-center rounded-3xl bg-white px-4 py-1 shadow-sm shadow-slate-200">
          <span class="border-r border-slate-200 pr-3 text-base font-semibold text-slate-700">+92</span>
          <input :value="phoneLocal" type="text" class="flex-1 cursor-not-allowed bg-transparent px-3 py-3 text-base text-slate-500 outline-none" readonly />
        </div>
        <p class="mt-1 px-2 text-xs text-slate-400">Your login number can't be changed here.</p>
      </div>

      <label class="mt-4 block">
        <span class="acc-label">Date of Birth</span>
        <input v-model="dob" type="date" :max="today" class="acc-field" :class="dob ? '' : 'text-slate-400'" />
      </label>

      <p v-if="error" class="mt-4 px-2 text-sm text-red-500">{{ error }}</p>

      <div class="mt-auto pt-8">
        <button type="button" class="acc-grad h-12 w-full text-base" :disabled="saving" @click="save">
          <Save :size="18" color="#171717" />
          {{ saving ? 'Saving...' : 'Save Changes' }}
        </button>
      </div>
    </div>
  </ProfileShell>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { Camera, Save } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { authApi } from "@/api/modules/auth.api";
import { userApi } from "@/api/modules/user.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";

const router = useRouter();
const queryClient = useQueryClient();
const { data: profile } = useQuery({
  queryKey: QUERY_KEYS.PROFILE,
  queryFn: () => authApi.profile().then((r) => r.data.data),
});
const user = computed(() => profile.value?.user || {});
const userId = computed(() => user.value.id || user.value._id);
const phoneLocal = computed(() =>
  String(user.value.phone_no || "").replace(/\D/g, "").replace(/^92/, "").replace(/^0/, "").replace(/^(\d{3})(\d+)/, "$1 $2")
);

// Backend stores date_of_birth as "MM/DD/YYYY" (same as mobile); <input type=date> uses YYYY-MM-DD
const toInput = (v) => {
  const [m, d, y] = String(v || "").split("/");
  return m && d && y ? `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : "";
};
const fromInput = (v) => {
  const [y, m, d] = String(v || "").split("-");
  return y && m && d ? `${m}/${d}/${y}` : "";
};
const today = new Date().toISOString().slice(0, 10);

const form = reactive({ name: "", email: "" });
const dob = ref("");
watch(
  profile,
  () => {
    form.name = user.value.name || "";
    form.email = user.value.email || "";
    dob.value = toInput(user.value.date_of_birth);
  },
  { immediate: true }
);

const error = ref("");
const saving = ref(false);
const save = async () => {
  error.value = "";
  if (!form.name.trim()) return (error.value = "Please enter your name.");
  if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) return (error.value = "Please enter a valid email.");
  saving.value = true;
  try {
    const payload = { name: form.name.trim(), email: form.email.trim() };
    if (dob.value) payload.date_of_birth = fromInput(dob.value);
    await userApi.update(userId.value, payload);
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });
    toast.success("Profile updated");
    router.push("/home/profile");
  } catch (err) {
    error.value = err?.response?.data?.message || "Your profile could not be updated. Please try again.";
  } finally {
    saving.value = false;
  }
};

const uploading = ref(false);
const onAvatarChange = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
  if (file.size > 2 * 1024 * 1024) return toast.error("Photo must be smaller than 2MB");
  uploading.value = true;
  try {
    const fd = new FormData();
    fd.append("image", file);
    await userApi.uploadAvatar(userId.value, fd);
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });
  } catch (err) {
    toast.error(err?.response?.data?.message || "Your photo could not be saved");
  } finally {
    uploading.value = false;
  }
};
</script>
