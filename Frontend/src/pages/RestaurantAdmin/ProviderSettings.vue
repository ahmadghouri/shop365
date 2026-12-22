<template>
  <div class="container mx-auto max-w-5xl px-4 py-6 pb-28">
    <PageHeader title="Business Settings"
      description="How customers see your business, when you take orders and how you deliver" />

    <div v-if="loading" class="space-y-6">
      <Skeleton class="h-72 w-full rounded-xl" />
      <div class="grid gap-6 lg:grid-cols-2">
        <Skeleton class="h-56 w-full rounded-xl" />
        <Skeleton class="h-56 w-full rounded-xl" />
      </div>
    </div>

    <!-- Never an empty form here: saving it would wipe the real settings. -->
    <Card v-else-if="loadError">
      <CardContent class="flex flex-wrap items-center gap-3 p-6 text-sm">
        <span class="text-destructive">{{ loadError }}</span>
        <Button variant="outline" size="sm" @click="loadSettings">Try again</Button>
      </CardContent>
    </Card>

    <form v-else class="space-y-6" novalidate @submit.prevent="saveSettings">
      <!-- The shop as customers see it -->
      <Card class="overflow-hidden">
        <div class="relative bg-gradient-to-br from-slate-100 to-slate-200" :class="imagePreview && !imageBroken ? 'h-44 sm:h-56' : 'h-36'">
          <img v-if="imagePreview && !imageBroken" :src="imagePreview" alt="" class="h-full w-full object-cover"
            @error="imageBroken = true" />
          <div v-else class="flex h-full flex-col items-center justify-end gap-2 px-4 pb-5 text-center text-slate-500">
            <Store class="h-9 w-9" />
            <p class="text-sm">{{ imageBroken ? 'The image could not be shown. Add it again.' : 'Add a photo so customers recognise your shop' }}</p>
          </div>
          <label for="provider-image"
            class="absolute right-3 top-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-sm font-medium text-slate-900 shadow transition hover:bg-white focus-within:ring-2 focus-within:ring-ring">
            <ImageIcon class="h-4 w-4" />
            {{ imagePreview ? 'Change image' : 'Add image' }}
            <input id="provider-image" type="file" accept="image/*" class="sr-only" @change="handleImageChange" />
          </label>
        </div>
        <CardContent class="p-5 sm:p-6">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 class="text-xl font-bold">{{ business?.name }}</h2>
            <span v-if="business?.is_closed" class="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
              <span class="h-1.5 w-1.5 rounded-full bg-red-500" />
              Closed by you
            </span>
            <span v-else-if="hasHours" class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
              :class="isOpenNow ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'">
              <span class="h-1.5 w-1.5 rounded-full" :class="isOpenNow ? 'bg-emerald-500' : 'bg-muted-foreground'" />
              {{ isOpenNow ? 'Open now' : 'Closed now' }}
            </span>
          </div>
          <p class="text-sm text-muted-foreground">{{ business?.type }}</p>
          <ul class="mt-3 flex flex-wrap gap-2 text-sm" aria-label="What customers see">
            <li v-for="fact in facts" :key="fact.text" class="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1">
              <component :is="fact.icon" class="h-3.5 w-3.5 text-muted-foreground" /> {{ fact.text }}
            </li>
          </ul>
          <p class="mt-3 text-xs text-muted-foreground">
            {{ selectedImage ? 'The new image uploads when you save.' : 'This changes as you edit below. Images: PNG, JPG or WebP, up to 2 MB, wide ones look best.' }}
          </p>
        </CardContent>
        <div v-if="missing.length" class="flex items-start gap-2 border-t bg-amber-50 px-5 py-3 text-sm text-amber-900 sm:px-6">
          <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
          <span><span class="font-medium">Still to do:</span> {{ missing.join(', ') }}</span>
        </div>
      </Card>

      <!-- Close now / open again: works at once, no Save needed -->
      <Card :class="business?.is_closed ? 'border-red-200 bg-red-50' : ''">
        <CardContent class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            :class="business?.is_closed ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700'">
            <Power class="h-5 w-5" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="font-semibold">{{ business?.is_closed ? 'Your shop is closed' : 'Need to close for a while?' }}</p>
            <p class="mt-0.5 text-sm text-muted-foreground">
              <template v-if="business?.is_closed">
                Customers see your shop as Closed{{ closedSince ? ` since ${closedSince}` : '' }}, even inside your opening hours. Open it again when you are ready.
              </template>
              <template v-else>
                For a holiday, a power cut or when you are too busy. Customers will see your shop as Closed until you open it again. Your opening hours stay the same.
              </template>
            </p>
          </div>
          <Button v-if="business?.is_closed" type="button" class="shrink-0"
            :disabled="switchingClosed" @click="setClosed(false)">
            <Loader2 v-if="switchingClosed" class="mr-2 h-4 w-4 animate-spin" />
            <Power v-else class="mr-2 h-4 w-4" />
            Open shop again
          </Button>
          <Button v-else type="button" variant="outline" class="shrink-0 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
            :disabled="switchingClosed" @click="confirmClose = true">
            <Power class="mr-2 h-4 w-4" />
            Close shop now
          </Button>
        </CardContent>
      </Card>

      <div class="grid gap-6 lg:grid-cols-2">
        <!-- Opening hours -->
        <Card>
          <SectionHead :icon="Clock" title="Opening hours" subtitle="The same every day." />
          <CardContent class="space-y-5 pt-0">
            <div class="grid grid-cols-2 gap-4">
              <Field id="opening-time" label="Opens at" :error="errors.opening_time">
                <Input id="opening-time" v-model="form.opening_time" type="time" :class="errClass('opening_time')" />
              </Field>
              <Field id="closing-time" label="Closes at" :error="errors.closing_time">
                <Input id="closing-time" v-model="form.closing_time" type="time" :class="errClass('closing_time')" />
              </Field>
            </div>
            <div v-if="hasHours">
              <!-- The day from midnight to midnight, with the open hours filled in -->
              <div class="relative h-2.5 rounded-full bg-muted" aria-hidden="true">
                <span v-for="part in openParts" :key="part.left" class="absolute inset-y-0 rounded-full bg-emerald-400"
                  :style="{ left: `${part.left}%`, width: `${part.width}%` }" />
                <span class="absolute -inset-y-1 w-0.5 rounded bg-foreground" :style="{ left: `${nowPercent}%` }" />
              </div>
              <div class="mt-1.5 flex justify-between text-[11px] text-muted-foreground" aria-hidden="true">
                <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span>
              </div>
              <p class="mt-2 text-sm text-muted-foreground">{{ hoursSummary }}</p>
            </div>
          </CardContent>
        </Card>

        <!-- Orders & delivery -->
        <Card>
          <SectionHead :icon="Bike" title="Orders & delivery" subtitle="Order limit, delivery fee and time." />
          <CardContent class="space-y-5 pt-0">
            <div class="grid grid-cols-2 gap-4">
              <Field id="minimum-order" label="Minimum order" :error="errors.minimum_order"
                :hint="Number(form.minimum_order) > 0 ? '' : 'No minimum'">
                <PrefixInput prefix="Rs">
                  <Input id="minimum-order" v-model.number="form.minimum_order" type="number" min="0" step="1" placeholder="0"
                    class="pl-10" :class="errClass('minimum_order')" />
                </PrefixInput>
              </Field>
              <Field id="delivery-fee" label="Delivery fee" :error="errors.delivery_fee"
                :hint="Number(form.delivery_fee) > 0 ? '' : 'Free delivery'">
                <PrefixInput prefix="Rs">
                  <Input id="delivery-fee" v-model.number="form.delivery_fee" type="number" min="0" step="1" placeholder="0"
                    class="pl-10" :class="errClass('delivery_fee')" />
                </PrefixInput>
              </Field>
            </div>
            <Field id="delivery-time" label="Delivery time">
              <Input id="delivery-time" v-model="form.delivery_time" type="text" placeholder="e.g. 30-45 min" />
              <div class="flex flex-wrap gap-2 pt-1">
                <Chip v-for="t in DELIVERY_TIMES" :key="t" :active="form.delivery_time === t" @click="form.delivery_time = t">
                  {{ t }}
                </Chip>
              </div>
            </Field>
          </CardContent>
        </Card>
      </div>

      <!-- Delivery area -->
      <Card class="overflow-hidden">
        <div class="grid md:grid-cols-2">
          <div>
            <SectionHead :icon="MapPin" title="Location and your riders"
              subtitle="Orders outside your riders' distance go to Shop365 riders. Without riders of your own, all orders do." />
            <CardContent class="space-y-5 pt-0">
              <div class="space-y-3">
                <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Button type="button" variant="outline" size="sm" :disabled="locating" @click="useCurrentLocation">
                    <Loader2 v-if="locating" class="mr-2 h-4 w-4 animate-spin" />
                    <LocateFixed v-else class="mr-2 h-4 w-4" />
                    Use my current location
                  </Button>
                  <button v-if="hasLocation" type="button" class="text-sm text-muted-foreground hover:text-destructive"
                    @click="clearLocation">Clear</button>
                </div>
                <div class="grid grid-cols-2 gap-4">
                  <Field id="latitude" label="Latitude" :error="errors.latitude">
                    <Input id="latitude" v-model="form.latitude" type="number" step="any" placeholder="29.6100" :class="errClass('latitude')" />
                  </Field>
                  <Field id="longitude" label="Longitude" :error="errors.longitude">
                    <Input id="longitude" v-model="form.longitude" type="number" step="any" placeholder="73.1300" :class="errClass('longitude')" />
                  </Field>
                </div>
                <p class="text-xs text-muted-foreground">Press the button while you are at the shop, or copy the numbers from Google Maps.</p>
              </div>

              <Field id="rider-radius" label="Your riders deliver up to" :error="errors.rider_radius_km"
                hint="You can still send any single order to Shop365 riders from the Orders page.">
                <div class="relative w-36">
                  <Input id="rider-radius" v-model="form.rider_radius_km" type="number" min="0" step="0.5" placeholder="No limit"
                    class="pr-10" :class="errClass('rider_radius_km')" />
                  <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">km</span>
                </div>
                <div class="flex flex-wrap gap-2 pt-1">
                  <Chip v-for="km in RADIUS_PRESETS" :key="km" :active="Number(form.rider_radius_km) === km"
                    @click="form.rider_radius_km = km">{{ km }} km</Chip>
                  <Chip :active="form.rider_radius_km === '' || form.rider_radius_km === null" @click="form.rider_radius_km = ''">
                    No limit
                  </Chip>
                </div>
              </Field>
            </CardContent>
          </div>

          <div class="relative min-h-64 border-t bg-muted/40 md:border-l md:border-t-0">
            <template v-if="hasLocation">
              <iframe :src="embedLink" title="Business location" class="absolute inset-0 h-full w-full" loading="lazy"
                referrerpolicy="no-referrer-when-downgrade" />
              <a :href="mapsLink" target="_blank" rel="noopener"
                class="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow hover:bg-slate-50">
                <ExternalLink class="h-3.5 w-3.5" /> Open in Google Maps
              </a>
            </template>
            <div v-else class="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <MapPin class="h-7 w-7" />
              Set your location to see it on the map
            </div>
          </div>
        </div>
      </Card>

      <!-- Save bar: floats over the page only, never over the menu -->
      <transition enter-active-class="transition duration-200" enter-from-class="translate-y-6 opacity-0"
        leave-active-class="transition duration-150" leave-to-class="translate-y-6 opacity-0">
        <div v-if="isDirty || errorMessage"
          class="fixed inset-x-3 bottom-3 z-30 flex flex-col gap-3 rounded-xl border bg-background p-3 shadow-lg sm:left-auto sm:right-6 sm:flex-row sm:items-center sm:gap-6 sm:pl-5">
          <p class="text-sm sm:max-w-sm" :class="errorMessage ? 'text-destructive' : 'text-muted-foreground'" role="status">
            {{ errorMessage || 'You have unsaved changes' }}
          </p>
          <div v-if="isDirty" class="flex gap-2">
            <Button type="button" variant="outline" class="flex-1" :disabled="saving" @click="discardChanges">Discard</Button>
            <Button type="submit" class="flex-1 whitespace-nowrap" :disabled="saving">
              <Loader2 v-if="saving" class="mr-2 h-4 w-4 animate-spin" />
              <Save v-else class="mr-2 h-4 w-4" />
              {{ saving ? 'Saving…' : 'Save changes' }}
            </Button>
          </div>
          <Button v-else type="button" variant="outline" size="sm" @click="errorMessage = ''">Close</Button>
        </div>
      </transition>
    </form>

    <AlertDialog :open="confirmClose" @update:open="(open) => (confirmClose = open)">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Close your shop now?</AlertDialogTitle>
          <AlertDialogDescription>
            Customers will see "{{ business?.name }}" as Closed until you press "Open shop again". Orders you already have are not affected.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="destructive" :disabled="switchingClosed" @click="setClosed(true)">
            <Loader2 v-if="switchingClosed" class="mr-2 h-4 w-4 animate-spin" />
            Close shop
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <AlertDialog :open="Boolean(leaveAnswer)" @update:open="(open) => !open && answerLeave(false)">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>Your changes on this page will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <!-- A plain button: AlertDialogAction closes the dialog, which answers "stay" first. -->
          <Button variant="destructive" @click="answerLeave(true)">Leave</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<script setup>
import { computed, defineComponent, h, onMounted, onUnmounted, ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { toast } from 'vue3-toastify';
import { businessApi, shopImage } from '@/api/modules/business.api';
import { useAuthStore } from '@/stores/authStore';
import { uploadApi } from '@/api/modules/upload.api';
import PageHeader from '@/components/dashboard/PageHeader.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Bike, Clock, ExternalLink, Image as ImageIcon, Loader2, LocateFixed, MapPin, Power, Save, ShoppingBasket, Store, TriangleAlert,
} from 'lucide-vue-next';

// ---- Small layout pieces used only on this page ----
const SectionHead = defineComponent({
  props: { icon: [Object, Function], title: String, subtitle: String },
  setup(props) {
    return () =>
      h('div', { class: 'flex items-start gap-3 p-6 pb-4' }, [
        h('div', { class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary' },
          [h(props.icon, { class: 'h-4 w-4' })]),
        h('div', { class: 'min-w-0 flex-1' }, [
          h('p', { class: 'font-semibold' }, props.title),
          props.subtitle ? h('p', { class: 'mt-0.5 text-xs text-muted-foreground' }, props.subtitle) : null,
        ]),
      ]);
  },
});

const Field = defineComponent({
  props: { id: String, label: String, error: String, hint: String },
  setup(props, { slots }) {
    return () =>
      h('div', { class: 'space-y-1.5' }, [
        h(Label, { for: props.id }, () => props.label),
        slots.default?.(),
        props.error
          ? h('p', { class: 'text-xs text-destructive' }, props.error)
          : props.hint
            ? h('p', { class: 'text-xs text-muted-foreground' }, props.hint)
            : null,
      ]);
  },
});

const PrefixInput = defineComponent({
  props: { prefix: String },
  setup(props, { slots }) {
    return () =>
      h('div', { class: 'relative' }, [
        h('span', { class: 'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground' }, props.prefix),
        slots.default?.(),
      ]);
  },
});

const Chip = defineComponent({
  props: { active: Boolean },
  emits: ['click'],
  setup(props, { slots, emit }) {
    return () =>
      h('button', {
        type: 'button',
        'aria-pressed': props.active,
        class: [
          'rounded-full border px-3 py-1 text-xs font-medium transition',
          props.active ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
        ],
        onClick: () => emit('click'),
      }, slots.default?.());
  },
});

// ---- State ----
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const DELIVERY_TIMES = ['20-30 min', '30-45 min', '45-60 min', '60-90 min'];
const RADIUS_PRESETS = [2, 3, 5, 10];

const loading = ref(true);
const saving = ref(false);
const locating = ref(false);
const errorMessage = ref('');
const loadError = ref('');
const errors = ref({});
const selectedImage = ref(null);
const imagePreview = ref('');
const imageBroken = ref(false);
const savedImage = ref('');
const business = ref(null);
const savedSnapshot = ref('');
const form = ref(emptyForm());

function emptyForm() {
  return {
    opening_time: '',
    closing_time: '',
    minimum_order: 0,
    delivery_fee: 0,
    delivery_time: '',
    latitude: '',
    longitude: '',
    rider_radius_km: '',
  };
}

const snapshot = () => JSON.stringify(form.value);
const isDirty = computed(() => !loading.value && !loadError.value && (snapshot() !== savedSnapshot.value || !!selectedImage.value));

// ---- Derived ----
const toMinutes = (t) => {
  if (!/^\d{2}:\d{2}$/.test(t || '')) return null;
  const [hh, mm] = t.split(':').map(Number);
  return hh * 60 + mm;
};

const formatTime = (t) => {
  const m = toMinutes(t);
  if (m == null) return t;
  const hh = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return `${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? 'AM' : 'PM'}`;
};

const minutesNow = () => new Date().getHours() * 60 + new Date().getMinutes();
const nowMinutes = ref(minutesNow());
const clock = setInterval(() => (nowMinutes.value = minutesNow()), 30 * 1000);

// Handles overnight hours, e.g. 18:00 – 02:00.
const isOpenNow = computed(() => {
  const open = toMinutes(form.value.opening_time);
  const close = toMinutes(form.value.closing_time);
  if (open == null || close == null) return false;
  const m = nowMinutes.value;
  if (open === close) return true;
  return open < close ? m >= open && m < close : m >= open || m < close;
});

const hoursSummary = computed(() => {
  const open = toMinutes(form.value.opening_time);
  const close = toMinutes(form.value.closing_time);
  if (open == null || close == null) return '';
  if (open === close) return 'Open 24 hours.';
  const span = close > open ? close - open : 24 * 60 - open + close;
  const overnight = close < open ? ' (closes after midnight)' : '';
  return `Open ${formatTime(form.value.opening_time)} – ${formatTime(form.value.closing_time)}, ${Math.floor(span / 60)}h${span % 60 ? ` ${span % 60}m` : ''} a day${overnight}.`;
});

const hasLocation = computed(() => form.value.latitude !== '' && form.value.longitude !== ''
  && Number.isFinite(Number(form.value.latitude)) && Number.isFinite(Number(form.value.longitude)));
const mapsLink = computed(() => `https://www.google.com/maps/search/?api=1&query=${form.value.latitude},${form.value.longitude}`);
const embedLink = computed(() => `https://maps.google.com/maps?q=${form.value.latitude},${form.value.longitude}&z=15&output=embed`);

const hasHours = computed(() => toMinutes(form.value.opening_time) != null && toMinutes(form.value.closing_time) != null);

const DAY_MINUTES = 24 * 60;
const percentOfDay = (minutes) => (minutes / DAY_MINUTES) * 100;
/** The open part of the day, as positions on the day bar; hours past midnight make two parts. */
const openParts = computed(() => {
  const open = percentOfDay(toMinutes(form.value.opening_time));
  const close = percentOfDay(toMinutes(form.value.closing_time));
  if (open === close) return [{ left: 0, width: 100 }];
  if (open < close) return [{ left: open, width: close - open }];
  return [{ left: 0, width: close }, { left: open, width: 100 - open }];
});
const nowPercent = computed(() => percentOfDay(nowMinutes.value));

const rupees = (value) => `Rs ${Number(value).toLocaleString()}`;
const facts = computed(() => {
  const f = form.value;
  return [
    { icon: Clock, text: f.delivery_time || 'Delivery time not set' },
    { icon: Bike, text: Number(f.delivery_fee) > 0 ? `${rupees(f.delivery_fee)} delivery` : 'Free delivery' },
    ...(Number(f.minimum_order) > 0 ? [{ icon: ShoppingBasket, text: `Minimum ${rupees(f.minimum_order)}` }] : []),
  ];
});

const missing = computed(() =>
  [
    !imagePreview.value && 'shop image',
    !hasHours.value && 'opening hours',
    !form.value.delivery_time && 'delivery time',
    !hasLocation.value && 'shop location',
  ].filter(Boolean),
);

// ---- Helpers ----
const errClass = (key) => (errors.value[key] ? 'border-destructive focus-visible:ring-destructive' : '');

/** Shows `url` as the shop image; a picked file's temporary URL is released when replaced. */
const showImage = (url) => {
  if (imagePreview.value.startsWith('blob:')) URL.revokeObjectURL(imagePreview.value);
  imagePreview.value = url;
  imageBroken.value = false;
};

const applyBusiness = (saved) => {
  business.value = saved;
  form.value = {
    opening_time: saved.opening_time || '',
    closing_time: saved.closing_time || '',
    minimum_order: saved.minimum_order || 0,
    delivery_fee: saved.delivery_fee || 0,
    delivery_time: saved.delivery_time || '',
    latitude: saved.location?.latitude ?? '',
    longitude: saved.location?.longitude ?? '',
    rider_radius_km: saved.rider_radius_km ?? '',
  };
  savedImage.value = shopImage(saved);
  showImage(savedImage.value);
  selectedImage.value = null;
  savedSnapshot.value = snapshot();
};

const useCurrentLocation = () => {
  errorMessage.value = '';
  if (!navigator.geolocation) {
    errorMessage.value = 'Your browser cannot share its location. Enter latitude and longitude manually.';
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.value.latitude = Number(pos.coords.latitude.toFixed(6));
      form.value.longitude = Number(pos.coords.longitude.toFixed(6));
      locating.value = false;
    },
    () => {
      errorMessage.value = 'Could not get your location. Allow location access or enter it manually.';
      locating.value = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
};

const clearLocation = () => {
  form.value.latitude = '';
  form.value.longitude = '';
};

const handleImageChange = (event) => {
  const file = event.target.files[0];
  event.target.value = ''; // the same file can be picked again after Discard
  errorMessage.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    errorMessage.value = 'Please select a valid image file.';
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    errorMessage.value = 'Business image must be less than 2MB.';
    return;
  }
  selectedImage.value = file;
  showImage(URL.createObjectURL(file));
};

const validate = () => {
  const f = form.value;
  const next = {};
  if (!f.opening_time) next.opening_time = 'Required';
  if (!f.closing_time) next.closing_time = 'Required';
  if (!(Number(f.minimum_order) >= 0)) next.minimum_order = 'Must be 0 or more';
  if (!(Number(f.delivery_fee) >= 0)) next.delivery_fee = 'Must be 0 or more';

  const latSet = f.latitude !== '' && f.latitude !== null;
  const lngSet = f.longitude !== '' && f.longitude !== null;
  if (latSet !== lngSet) {
    next[latSet ? 'longitude' : 'latitude'] = 'Enter both latitude and longitude';
  } else if (latSet) {
    if (Math.abs(Number(f.latitude)) > 90) next.latitude = 'Must be between -90 and 90';
    if (Math.abs(Number(f.longitude)) > 180) next.longitude = 'Must be between -180 and 180';
  }

  if (f.rider_radius_km !== '' && f.rider_radius_km !== null) {
    const km = Number(f.rider_radius_km);
    if (!(km > 0 && km <= 200)) next.rider_radius_km = 'Enter a distance between 0.5 and 200 km';
    else if (!latSet) next.rider_radius_km = 'Set your shop location first — the distance is measured from it';
  }

  errors.value = next;
  return Object.keys(next).length === 0;
};

// ---- Load / save ----
const loadSettings = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const response = await businessApi.getOwn();
    applyBusiness(response.data.data);
  } catch (error) {
    loadError.value = error?.response?.data?.message || 'Could not load your business settings.';
  } finally {
    loading.value = false;
  }
};

const discardChanges = () => {
  form.value = JSON.parse(savedSnapshot.value);
  showImage(savedImage.value);
  selectedImage.value = null;
  errors.value = {};
  errorMessage.value = '';
};

const saveSettings = async () => {
  errorMessage.value = '';
  if (!validate()) {
    errorMessage.value = 'Please fix the highlighted fields.';
    return;
  }
  saving.value = true;
  try {
    let image;
    if (selectedImage.value) {
      const uploadData = new FormData();
      uploadData.append('image', selectedImage.value);
      uploadData.append('folder', 'providers');
      const uploadResponse = await uploadApi.image(uploadData);
      image = uploadResponse.data.data.url;
    }

    const f = form.value;
    const response = await businessApi.updateOwn({
      opening_time: f.opening_time,
      closing_time: f.closing_time,
      minimum_order: Number(f.minimum_order) || 0,
      delivery_fee: Number(f.delivery_fee) || 0,
      delivery_time: f.delivery_time,
      latitude: f.latitude === '' ? null : f.latitude,
      longitude: f.longitude === '' ? null : f.longitude,
      rider_radius_km: f.rider_radius_km === '' ? null : f.rider_radius_km,
      ...(image ? { image } : {}),
    });
    applyBusiness(response.data.data);
    toast.success('Business settings saved');
  } catch (error) {
    errorMessage.value = error?.response?.data?.message || 'Unable to update business settings.';
  } finally {
    saving.value = false;
  }
};

// ---- Close now / open again (separate from the Save bar) ----
const confirmClose = ref(false);
const switchingClosed = ref(false);
const closedSince = computed(() => {
  const at = business.value?.closed_at;
  if (!at) return '';
  return new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
});
const setClosed = async (isClosed) => {
  switchingClosed.value = true;
  try {
    const response = await businessApi.setOwnClosed(isClosed);
    const saved = response.data.data;
    // Only the closed state changes; unsaved edits in the form stay as they are.
    business.value = { ...business.value, is_closed: saved.is_closed, closed_at: saved.closed_at };
    confirmClose.value = false;
    toast.success(isClosed ? 'Your shop is closed. Customers see it as Closed.' : 'Your shop is open again');
  } catch (error) {
    toast.error(error?.response?.data?.message || 'Could not change the shop status. Please try again.');
  } finally {
    switchingClosed.value = false;
  }
};

// ---- Leaving with unsaved changes ----
const authStore = useAuthStore();
const leaveAnswer = ref(null);
const answerLeave = (leave) => {
  leaveAnswer.value?.(leave);
  leaveAnswer.value = null;
};
onBeforeRouteLeave(() => {
  // After Logout nothing can be saved any more.
  if (!isDirty.value || !authStore.isAuthenticated) return true;
  return new Promise((resolve) => {
    leaveAnswer.value = resolve;
  });
});
const warnBeforeUnload = (event) => {
  if (isDirty.value) event.preventDefault();
};

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeUnload);
  loadSettings();
});
onUnmounted(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload);
  clearInterval(clock);
  showImage('');
});
</script>
