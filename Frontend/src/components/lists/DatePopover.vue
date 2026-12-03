<template>
  <!-- Small calendar popover in the app's style (replaces the browser's native date picker) -->
  <div class="w-[300px] rounded-3xl bg-white p-4 text-slate-900 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.45)] ring-1 ring-slate-100" @click.stop>
    <!-- Month switcher -->
    <div class="mb-3 flex items-center justify-between">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
        :disabled="!canGoBack"
        aria-label="Previous month"
        @click="shift(-1)"
      >
        <ChevronLeft :size="18" />
      </button>
      <p class="text-[15px] font-semibold">{{ monthLabel }}</p>
      <button type="button" class="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-slate-100" aria-label="Next month" @click="shift(1)">
        <ChevronRight :size="18" />
      </button>
    </div>

    <!-- Weekdays -->
    <div class="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
      <span v-for="d in WEEKDAYS" :key="d" class="py-1">{{ d }}</span>
    </div>

    <!-- Days -->
    <div class="mt-1 grid grid-cols-7 gap-y-1">
      <span v-for="n in leadingBlanks" :key="`b${n}`"></span>
      <button
        v-for="day in daysInMonth"
        :key="day"
        type="button"
        class="mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition"
        :class="dayClass(day)"
        :disabled="isPast(day)"
        @click="pick(day)"
      >
        {{ day }}
      </button>
    </div>

    <!-- Footer -->
    <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
      <button type="button" class="text-sm font-medium text-slate-500 hover:text-red-500" @click="$emit('select', null)">
        {{ modelValue ? 'Remove date' : 'Cancel' }}
      </button>
      <div class="flex gap-1.5">
        <button
          v-for="q in QUICK"
          :key="q.label"
          type="button"
          class="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
          @click="$emit('select', addDays(q.days))"
        >
          {{ q.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";

const props = defineProps({
  /** currently chosen date (Date or ISO string), or null */
  modelValue: { type: [Date, String], default: null },
});
const emit = defineEmits(["select"]);

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const QUICK = [
  { label: "+1 week", days: 7 },
  { label: "+1 month", days: 30 },
];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const today = startOfDay(new Date());
const selected = computed(() => (props.modelValue ? startOfDay(new Date(props.modelValue)) : null));

// month being shown
const view = ref(new Date((selected.value || today).getFullYear(), (selected.value || today).getMonth(), 1));
const monthLabel = computed(() => view.value.toLocaleDateString("en-PK", { month: "long", year: "numeric" }));
const daysInMonth = computed(() => new Date(view.value.getFullYear(), view.value.getMonth() + 1, 0).getDate());
const leadingBlanks = computed(() => view.value.getDay());
const canGoBack = computed(() => view.value > new Date(today.getFullYear(), today.getMonth(), 1));
const shift = (n) => (view.value = new Date(view.value.getFullYear(), view.value.getMonth() + n, 1));

const dateOf = (day) => new Date(view.value.getFullYear(), view.value.getMonth(), day);
const same = (a, b) => a && b && a.getTime() === b.getTime();
const isPast = (day) => dateOf(day) < today;
const dayClass = (day) => {
  const d = dateOf(day);
  if (same(d, selected.value)) return "bg-[#FCD34D] font-semibold text-slate-950 shadow-sm";
  if (isPast(day)) return "cursor-not-allowed text-slate-300";
  if (same(d, today)) return "font-semibold text-amber-700 ring-1 ring-amber-300 hover:bg-amber-50";
  return "text-slate-700 hover:bg-slate-100";
};

const pick = (day) => emit("select", dateOf(day));
const addDays = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
</script>
