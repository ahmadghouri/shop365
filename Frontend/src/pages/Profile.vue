<template>
  <div class="container mx-auto max-w-5xl px-4 py-6">
    <PageHeader title="My Profile" description="Your details, photo and password" />

    <div v-if="isLoading" class="space-y-6">
      <Skeleton class="h-36 w-full rounded-xl" />
      <div class="grid gap-6 lg:grid-cols-2">
        <Skeleton class="h-96 w-full rounded-xl" />
        <Skeleton class="h-96 w-full rounded-xl" />
      </div>
    </div>

    <Card v-else-if="!profile">
      <CardContent class="flex flex-wrap items-center gap-3 p-6 text-sm">
        <span class="text-destructive">Your profile could not be loaded.</span>
        <Button variant="outline" size="sm" :disabled="isFetching" @click="refetch()">Try again</Button>
      </CardContent>
    </Card>

    <div v-else class="space-y-6">
      <!-- Who is signed in -->
      <Card>
        <CardContent class="flex flex-col items-center gap-5 p-6 text-center sm:flex-row sm:text-left">
          <div class="relative shrink-0">
            <div class="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-primary text-2xl font-semibold text-primary-foreground">
              <img v-if="user.image && !photoBroken" :src="user.image" alt="Your photo" class="h-full w-full object-cover"
                @error="photoBroken = true" />
              <span v-else>{{ initials }}</span>
            </div>
            <label
              class="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border bg-background shadow-sm transition hover:bg-muted focus-within:ring-2 focus-within:ring-ring"
              title="Change photo">
              <Loader2 v-if="uploadingPhoto" class="h-4 w-4 animate-spin" />
              <Camera v-else class="h-4 w-4" />
              <input type="file" accept="image/*" class="sr-only" aria-label="Change photo" :disabled="uploadingPhoto"
                @change="changePhoto" />
            </label>
          </div>

          <div class="min-w-0 max-w-full flex-1">
            <h2 class="break-words text-xl font-bold">{{ user.name || 'No name yet' }}</h2>
            <ul class="mt-2 flex flex-wrap justify-center gap-2 text-sm sm:justify-start">
              <li v-for="fact in facts" :key="fact.text"
                class="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-muted px-3 py-1">
                <component :is="fact.icon" class="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span class="truncate">{{ fact.text }}</span>
              </li>
            </ul>
            <p class="mt-2 text-xs text-muted-foreground">Photo: any image up to 2 MB.</p>
          </div>

          <Button variant="outline" class="w-full text-destructive hover:text-destructive sm:w-auto" @click="confirmLogout = true">
            <LogOut class="mr-2 h-4 w-4" /> Log out
          </Button>
        </CardContent>
      </Card>

      <div class="grid items-start gap-6 lg:grid-cols-2">
        <!-- Personal info -->
        <Card>
          <CardContent class="p-6">
            <div class="mb-5 flex items-start gap-3">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UserRound class="h-4 w-4" />
              </div>
              <div>
                <p class="font-semibold">Personal info</p>
                <p class="mt-0.5 text-xs text-muted-foreground">Your name is shown in the menu.</p>
              </div>
            </div>

            <form class="space-y-5" novalidate @submit.prevent="saveProfile">
              <div class="space-y-1.5">
                <Label for="profile-name">Full name</Label>
                <Input id="profile-name" v-model="form.name" autocomplete="name" placeholder="Your name"
                  :class="errors.name && 'border-destructive'" @input="errors.name = ''" />
                <p v-if="errors.name" class="text-xs text-destructive">{{ errors.name }}</p>
              </div>

              <div class="space-y-1.5">
                <Label for="profile-phone">Phone number</Label>
                <div class="relative">
                  <Input id="profile-phone" :model-value="user.phone_no" readonly class="bg-muted pr-10 text-muted-foreground" />
                  <Lock class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
                <p class="text-xs text-muted-foreground">You log in with this number. It can't be changed here.</p>
              </div>

              <div class="space-y-1.5">
                <Label for="profile-email">Email <span class="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="profile-email" v-model="form.email" type="email" autocomplete="email" placeholder="you@example.com"
                  :class="errors.email && 'border-destructive'" @input="errors.email = ''" />
                <p v-if="errors.email" class="text-xs text-destructive">{{ errors.email }}</p>
              </div>

              <div class="space-y-1.5">
                <Label for="profile-address">Address <span class="font-normal text-muted-foreground">(optional)</span></Label>
                <Textarea id="profile-address" v-model="form.address" rows="3" class="resize-none"
                  placeholder="House, street, area, city" :class="errors.address && 'border-destructive'"
                  @input="errors.address = ''" />
                <p v-if="errors.address" class="text-xs text-destructive">{{ errors.address }}</p>
              </div>

              <div class="flex flex-wrap items-center justify-end gap-2">
                <p v-if="isDirty" class="w-full text-right text-sm sm:mr-auto sm:w-auto sm:text-left text-muted-foreground">You have unsaved changes</p>
                <Button v-if="isDirty" type="button" variant="outline" :disabled="saving" @click="resetForm">Discard</Button>
                <Button type="submit" :disabled="!isDirty || saving">
                  <Loader2 v-if="saving" class="mr-2 h-4 w-4 animate-spin" />
                  {{ saving ? 'Saving…' : 'Save changes' }}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <!-- Password -->
        <Card>
          <CardContent class="p-6">
            <div class="mb-5 flex items-start gap-3">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <KeyRound class="h-4 w-4" />
              </div>
              <div class="flex-1">
                <p class="font-semibold">Change password</p>
                <p class="mt-0.5 text-xs text-muted-foreground">Use one that you don't use anywhere else.</p>
              </div>
              <Button type="button" variant="ghost" size="sm" :aria-pressed="showPasswords" @click="showPasswords = !showPasswords">
                <component :is="showPasswords ? EyeOff : Eye" class="mr-2 h-4 w-4" />
                {{ showPasswords ? 'Hide' : 'Show' }}
              </Button>
            </div>

            <form class="space-y-5" novalidate @submit.prevent="savePassword">
              <div v-for="field in PASSWORD_FIELDS" :key="field.key" class="space-y-1.5">
                <Label :for="`password-${field.key}`">{{ field.label }}</Label>
                <Input :id="`password-${field.key}`" v-model="password[field.key]" :type="showPasswords ? 'text' : 'password'"
                  :autocomplete="field.autocomplete" @input="passwordError = ''" />
              </div>

              <ul class="space-y-1.5 text-xs" aria-label="Password rules">
                <li v-for="rule in passwordRules" :key="rule.text" class="flex items-center gap-2"
                  :class="rule.ok ? 'text-emerald-700' : 'text-muted-foreground'">
                  <component :is="rule.ok ? CheckCircle2 : Circle" class="h-3.5 w-3.5" /> {{ rule.text }}
                </li>
              </ul>

              <div class="flex flex-wrap items-center justify-end gap-3">
                <p v-if="passwordError" class="mr-auto text-sm text-destructive" role="alert">{{ passwordError }}</p>
                <Button type="submit" :disabled="savingPassword">
                  <Loader2 v-if="savingPassword" class="mr-2 h-4 w-4 animate-spin" />
                  {{ savingPassword ? 'Updating…' : 'Update password' }}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>

    <AlertDialog v-model:open="confirmLogout">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Log out?</AlertDialogTitle>
          <AlertDialogDescription>
            You will need your phone number and password to log in again.
            <template v-if="isDirty"> Your unsaved changes will be lost.</template>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="destructive" @click="logout">Log out</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<script setup>
// The dashboard's own profile page (/admin/profile). Customers use pages/profile/ProfileHub.vue.
import { computed, reactive, ref, watch } from "vue";
import { useQuery, useMutation, useQueryClient } from "@tanstack/vue-query";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import {
  CalendarDays, Camera, CheckCircle2, Circle, Eye, EyeOff, KeyRound, Loader2, Lock, LogOut, Phone, ShieldCheck, UserRound,
} from "lucide-vue-next";
import { authApi } from "@/api/modules/auth.api";
import { userApi } from "@/api/modules/user.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import PageHeader from "@/components/dashboard/PageHeader.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuthStore } from "@/stores/authStore";

const MAX_PHOTO_SIZE = 2 * 1024 * 1024;
const MIN_PASSWORD_LENGTH = 6;
const PASSWORD_FIELDS = [
  { key: "current", label: "Current password", autocomplete: "current-password" },
  { key: "next", label: "New password", autocomplete: "new-password" },
  { key: "confirm", label: "Repeat new password", autocomplete: "new-password" },
];

const router = useRouter();
const authStore = useAuthStore();
const queryClient = useQueryClient();

// ---- Profile ----
const { data: profile, isLoading, isFetching, refetch } = useQuery({
  queryKey: QUERY_KEYS.PROFILE,
  queryFn: () => authApi.profile().then((r) => r.data.data),
});
const reloadProfile = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILE });

const user = computed(() => profile.value?.user || {});
const userId = computed(() => user.value.id || user.value._id);
const initials = computed(() =>
  (user.value.name || "?").trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("")
);
const facts = computed(() => {
  const joined = user.value.createdAt || user.value.created_at;
  return [
    { icon: ShieldCheck, text: user.value.role === "admin" ? "Administrator" : "Restaurant Admin" },
    { icon: Phone, text: user.value.phone_no },
    joined && {
      icon: CalendarDays,
      text: `Since ${new Date(joined).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`,
    },
  ].filter((fact) => fact?.text);
});

// ---- Personal info ----
const FORM_FIELDS = ["name", "email", "address"];
const form = reactive({ name: "", email: "", address: "" });
const errors = reactive({ name: "", email: "", address: "" });
const saved = ref({ name: "", email: "", address: "" });

const changedFields = computed(() => FORM_FIELDS.filter((key) => form[key].trim() !== saved.value[key]));
const isDirty = computed(() => changedFields.value.length > 0);

const resetForm = () => {
  Object.assign(form, saved.value);
  Object.assign(errors, { name: "", email: "", address: "" });
};

watch(
  profile,
  () => {
    // A reload in the background (new photo, back to this tab) must not wipe what is being typed.
    const keepTyping = isDirty.value;
    saved.value = {
      name: user.value.name || "",
      email: user.value.email || "",
      // An emptied address is "", only accounts that never had one fall back to the household.
      address: user.value.address ?? profile.value?.household?.address ?? "",
    };
    if (!keepTyping) resetForm();
  },
  { immediate: true }
);

const { mutate: updateProfile, isPending: saving } = useMutation({
  mutationFn: (data) => userApi.update(userId.value, data),
  onSuccess: async (_, data) => {
    saved.value = { ...saved.value, ...data };
    resetForm();
    if (data.name) authStore.updateUser({ name: data.name });
    toast.success("Profile saved");
    await reloadProfile();
  },
  onError: (err) => toast.error(err?.response?.data?.message || "Your profile could not be saved"),
});

const saveProfile = () => {
  const name = form.name.trim();
  const email = form.email.trim();
  const address = form.address.trim();
  errors.name = name.length < 2 ? "Enter your name" : "";
  errors.email = email && !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email" : "";
  errors.address = address && address.length < 8 ? "Enter a complete address" : "";
  if (errors.name || errors.email || errors.address) return;
  updateProfile(Object.fromEntries(changedFields.value.map((key) => [key, form[key].trim()])));
};

// ---- Photo ----
const uploadingPhoto = ref(false);
const photoBroken = ref(false);
watch(() => user.value.image, () => (photoBroken.value = false));

const changePhoto = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) return toast.error("Please choose an image");
  if (file.size > MAX_PHOTO_SIZE) return toast.error("The photo must be smaller than 2 MB");
  uploadingPhoto.value = true;
  try {
    const data = new FormData();
    data.append("image", file);
    await userApi.uploadAvatar(userId.value, data);
    await reloadProfile();
    toast.success("Photo updated");
  } catch (err) {
    toast.error(err?.response?.data?.message || "Your photo could not be updated");
  } finally {
    uploadingPhoto.value = false;
  }
};

// ---- Password ----
const password = reactive({ current: "", next: "", confirm: "" });
const showPasswords = ref(false);
const passwordError = ref("");
const passwordRules = computed(() => [
  { text: `At least ${MIN_PASSWORD_LENGTH} characters`, ok: password.next.length >= MIN_PASSWORD_LENGTH },
  { text: "Different from the current one", ok: Boolean(password.next && password.current) && password.next !== password.current },
  { text: "Both new passwords match", ok: Boolean(password.next) && password.next === password.confirm },
]);

const { mutate: updatePassword, isPending: savingPassword } = useMutation({
  mutationFn: () => authApi.changePassword({ current_password: password.current, password: password.next }),
  onSuccess: () => {
    Object.assign(password, { current: "", next: "", confirm: "" });
    showPasswords.value = false;
    toast.success("Password updated");
  },
  onError: (err) => {
    passwordError.value = err?.response?.data?.message || "Your password could not be updated";
  },
});

const savePassword = () => {
  if (!password.current) return (passwordError.value = "Enter your current password");
  if (password.next.length < MIN_PASSWORD_LENGTH) {
    return (passwordError.value = `The new password needs at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (password.next === password.current) return (passwordError.value = "Choose a different password");
  if (password.next !== password.confirm) return (passwordError.value = "The new passwords don't match");
  updatePassword();
};

// ---- Log out ----
const confirmLogout = ref(false);
const logout = () => {
  confirmLogout.value = false;
  authStore.logout();
  router.push("/admin/login");
};
</script>
