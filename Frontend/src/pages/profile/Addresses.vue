<template>
  <!-- Copy of the mobile app's AddressesPage (LocationAddressManager + AddressCard) -->
  <ProfileShell>
    <div v-if="isLoading" class="space-y-3">
      <div v-for="i in 2" :key="i" class="glass-card h-[66px] animate-pulse rounded-2xl"></div>
    </div>

    <template v-else>
      <div
        v-for="a in addresses"
        :key="a._id"
        class="glass-card mb-3 rounded-2xl"
        :class="a.is_active ? '!border-2 !border-[#FCD34D]' : ''"
      >
        <div class="flex items-center px-4 py-3">
          <button type="button" class="flex min-w-0 flex-1 items-center text-left" :title="a.is_active ? 'Default address' : 'Set as default'" @click="activate(a)">
            <span class="mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50">
              <MapPin :size="18" color="#b77900" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold capitalize text-slate-900">{{ a.label || 'Address' }}</span>
              <span class="mt-0.5 block truncate text-xs text-slate-400">{{ a.address }}</span>
            </span>
            <Check v-if="a.is_active" :size="18" color="#EAB308" class="shrink-0" />
          </button>
          <button type="button" class="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 hover:bg-amber-100" title="Edit" @click="openForm(a)">
            <Pencil :size="15" color="#b77900" />
          </button>
          <button type="button" class="ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 hover:bg-red-100" title="Delete" @click="toDelete = a">
            <Trash2 :size="15" color="#ef4444" />
          </button>
        </div>
      </div>

      <button type="button" class="acc-grad mt-2 h-12 w-full px-4 text-sm !font-semibold" @click="openForm()">
        <Plus :size="16" color="#111827" />
        Add New Address
      </button>
    </template>

    <!-- Add / edit sheet -->
    <Teleport to="body">
      <div v-if="showForm" class="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 sm:items-center sm:px-5" @click.self="showForm = false">
        <div class="w-full max-w-md rounded-t-[20px] bg-[#FFF9E6] p-5 sm:rounded-[20px]">
          <p class="text-xl font-bold text-slate-950">{{ editing ? 'Edit Address' : 'Add New Address' }}</p>
  
          <span class="acc-label mt-4">Label</span>
          <div class="flex gap-2">
            <button
              v-for="l in labels"
              :key="l"
              type="button"
              class="flex-1 rounded-full py-2.5 text-sm font-semibold transition"
              :class="form.label === l ? 'bg-gradient-to-b from-[#FCD34D] to-[#EAB308] text-slate-900' : 'bg-white text-slate-600 shadow-sm shadow-slate-200'"
              @click="form.label = l"
            >{{ l }}</button>
          </div>
  
          <label class="mt-4 block">
            <span class="acc-label">Address</span>
            <textarea v-model="form.address" rows="2" class="acc-field resize-none" placeholder="House #, street, area, city"></textarea>
          </label>
  
          <p v-if="formError" class="mt-2 px-2 text-sm text-red-500">{{ formError }}</p>
  
          <div class="mt-5 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 bg-white py-3 font-semibold text-slate-700" @click="showForm = false">Cancel</button>
            <button type="button" class="acc-grad flex-1 py-3" :disabled="saving" @click="save">{{ saving ? 'Saving...' : 'Save' }}</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete confirm -->
    <Teleport to="body">
      <div v-if="toDelete" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6" @click.self="toDelete = null">
        <div class="w-full max-w-md rounded-[20px] bg-white p-6">
          <p class="text-2xl font-bold text-slate-900">Delete address?</p>
          <p class="mt-2 text-base leading-6 text-slate-500">"{{ toDelete.label }}" will be removed from your saved addresses.</p>
          <div class="mt-6 flex gap-3">
            <button type="button" class="flex-1 rounded-full border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50" @click="toDelete = null">Cancel</button>
            <button type="button" class="flex-1 rounded-full bg-red-500 py-3 font-semibold text-white hover:bg-red-600" :disabled="deleting" @click="remove">Delete</button>
          </div>
        </div>
      </div>
    </Teleport>
  </ProfileShell>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { Check, MapPin, Pencil, Plus, Trash2 } from "lucide-vue-next";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { accountApi } from "@/api/modules/account.api";

const KEY = ["account", "addresses"];
const queryClient = useQueryClient();
const { data, isLoading } = useQuery({ queryKey: KEY, queryFn: accountApi.addresses });
const addresses = computed(() => (Array.isArray(data.value) ? data.value : []));
const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

const labels = ["Home", "Work", "Other"];
const showForm = ref(false);
const editing = ref(null);
const saving = ref(false);
const formError = ref("");
const form = reactive({ label: "Home", address: "" });

const openForm = (a = null) => {
  editing.value = a;
  const l = String(a?.label || "Home");
  form.label = labels.find((x) => x.toLowerCase() === l.toLowerCase()) || l;
  form.address = a?.address || "";
  formError.value = "";
  showForm.value = true;
};

const save = async () => {
  if (form.address.trim().length < 5) return (formError.value = "Please enter a complete address.");
  saving.value = true;
  try {
    const payload = { label: form.label, address: form.address.trim() };
    if (editing.value) await accountApi.updateAddress(editing.value._id, payload);
    else await accountApi.createAddress(payload);
    await refresh();
    showForm.value = false;
  } catch (e) {
    formError.value = errMsg(e, "Couldn't save the address");
  } finally {
    saving.value = false;
  }
};

// Tapping a card makes it the default (same as mobile)
const activate = async (a) => {
  if (a.is_active) return;
  try {
    await accountApi.activateAddress(a._id);
    await refresh();
  } catch (e) {
    toast.error(errMsg(e, "Couldn't update the default address"));
  }
};

const toDelete = ref(null);
const deleting = ref(false);
const remove = async () => {
  deleting.value = true;
  try {
    await accountApi.deleteAddress(toDelete.value._id);
    await refresh();
    toDelete.value = null;
  } catch (e) {
    toast.error(errMsg(e, "Couldn't delete the address"));
  } finally {
    deleting.value = false;
  }
};
</script>
