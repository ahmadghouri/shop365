<template>
  <!-- Copy of the mobile app's ChangePasswordPage -->
  <ProfileShell>
    <div class="flex flex-1 flex-col">
      <div class="flex flex-col items-center pb-5 pt-5">
        <div class="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
          <LockKeyhole :size="32" color="#b77900" />
        </div>
        <p class="mt-4 text-center text-sm text-slate-500">Create a new password for your account.</p>
      </div>

      <label class="block">
        <span class="acc-label">Old Password</span>
        <input v-model="current" type="password" class="acc-field" placeholder="Enter old password" autocomplete="current-password" />
      </label>
      <label class="mt-4 block">
        <span class="acc-label">New Password</span>
        <input v-model="next" type="password" class="acc-field" placeholder="Enter new password" autocomplete="new-password" />
      </label>
      <label class="mt-4 block">
        <span class="acc-label">Confirm Password</span>
        <input v-model="confirm" type="password" class="acc-field" placeholder="Confirm new password" autocomplete="new-password" />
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
import { ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { LockKeyhole, Save } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { authApi } from "@/api/modules/auth.api";

const router = useRouter();
const current = ref("");
const next = ref("");
const confirm = ref("");
const error = ref("");
const saving = ref(false);

const save = async () => {
  error.value = "";
  if (!current.value || next.value.length < 4) return (error.value = "Password must be at least 4 characters.");
  if (next.value !== confirm.value) return (error.value = "Passwords do not match.");
  saving.value = true;
  try {
    await authApi.changePassword({ current_password: current.value, password: next.value });
    toast.success("Your password has been changed successfully.");
    router.push("/home/profile");
  } catch (err) {
    error.value = err?.response?.data?.message || "Your password could not be changed. Please try again.";
  } finally {
    saving.value = false;
  }
};
</script>
