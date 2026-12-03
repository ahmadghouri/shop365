<template>
  <!-- Create / edit a grocery list (mobile CreateMonthlyListModal) -->
  <Teleport to="body">
    <div class="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-6" @click.self="$emit('close')">
      <form class="w-full max-w-md rounded-t-[20px] bg-white px-6 pb-8 pt-5 sm:rounded-[20px]" @submit.prevent="save">
        <div class="mb-6 flex items-start justify-between">
          <div>
            <p class="text-2xl font-bold text-slate-950">{{ card ? 'Edit list' : 'Create new list' }}</p>
            <p class="mt-1 text-sm text-slate-400">{{ card ? 'Update your grocery list' : 'Give your grocery list a name' }}</p>
          </div>
          <button type="button" class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200" @click="$emit('close')">
            <X :size="19" color="#334155" />
          </button>
        </div>
  
        <label class="acc-label" for="list-name">List name</label>
        <input
          id="list-name"
          ref="nameInput"
          v-model="name"
          maxlength="50"
          placeholder="e.g. Monthly Home, Office Pantry"
          class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-slate-950 outline-none focus:border-[#EAB308]"
        />
  
        <label class="mt-5 flex cursor-pointer items-center justify-between rounded-2xl bg-amber-50 px-4 py-3">
          <span class="pr-3">
            <span class="block font-semibold text-slate-900">Auto-order this list</span>
            <span class="mt-0.5 block text-xs text-slate-500">Keep this list ready for automatic ordering.</span>
          </span>
          <input v-model="autoOrder" type="checkbox" class="peer sr-only" />
          <span class="relative h-7 w-12 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-[#FCD34D] after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5 peer-checked:after:bg-[#171717]"></span>
        </label>
  
        <p v-if="error" class="mt-3 text-sm text-red-500">{{ error }}</p>
  
        <button type="submit" class="acc-grad mt-6 h-12 w-full text-sm" :disabled="saving">
          {{ saving ? 'Saving…' : card ? 'Save changes' : 'Create list' }}
        </button>
      </form>
    </div>
  </Teleport>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { X } from "lucide-vue-next";
import { monthlyListApi } from "@/api/modules/monthly-list.api";

const props = defineProps({ card: { type: Object, default: null } });
const emit = defineEmits(["close", "saved"]);

const name = ref(props.card?.name || "");
const autoOrder = ref(!!props.card?.auto_order_enabled);
const saving = ref(false);
const error = ref("");
const nameInput = ref(null);
onMounted(() => nameInput.value?.focus());

const save = async () => {
  const n = name.value.trim();
  if (!n) return (error.value = "Please enter a name such as Monthly Home or Office Pantry.");
  error.value = "";
  saving.value = true;
  try {
    const saved = props.card
      ? await monthlyListApi.update(props.card._id, { name: n, auto_order_enabled: autoOrder.value })
      : await monthlyListApi.create({ name: n, auto_order_enabled: autoOrder.value });
    emit("saved", saved, !props.card);
  } catch (e) {
    error.value = e?.response?.data?.message || "Could not save the list. Please try again.";
  } finally {
    saving.value = false;
  }
};
</script>
