<template>
  <div class="container mx-auto max-w-4xl px-4 py-6 pb-28">
    <PageHeader
      title="POS connection"
      description="Link the till in your shop with your Shop365 page."
    />

    <Skeleton v-if="connectionQuery.isLoading.value" class="h-72 w-full rounded-xl" />

    <Card v-else-if="!connection">
      <CardContent class="flex flex-wrap items-center gap-3 p-6 text-sm">
        <span class="text-destructive">Could not load your POS connection.</span>
        <Button variant="outline" size="sm" @click="connectionQuery.refetch()">Try again</Button>
      </CardContent>
    </Card>

    <div v-else class="space-y-6">
      <!-- Status: the till, the link and Shop365 -->
      <Card class="overflow-hidden">
        <CardContent class="p-0">
          <div class="flex items-center justify-center gap-3 bg-muted/40 px-4 py-8 sm:gap-6">
            <div class="flex w-24 flex-col items-center gap-2 text-center">
              <span class="flex h-14 w-14 items-center justify-center rounded-2xl border bg-background shadow-sm">
                <MonitorSmartphone class="h-7 w-7" />
              </span>
              <span class="text-sm font-medium">Your POS</span>
            </div>
            <div class="flex max-w-48 flex-1 items-center gap-2" aria-hidden="true">
              <span class="flex-1 border-t-2" :class="state.line" />
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" :class="state.circle">
                <component :is="state.icon" class="h-5 w-5" />
              </span>
              <span class="flex-1 border-t-2" :class="state.line" />
            </div>
            <div class="flex w-24 flex-col items-center gap-2 text-center">
              <img src="/Appicon.png" alt="" class="h-14 w-14 rounded-2xl shadow-sm" />
              <span class="text-sm font-medium">Shop365</span>
            </div>
          </div>

          <div class="flex flex-col gap-4 border-t p-6 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0" aria-live="polite">
              <h2 class="text-lg font-semibold">{{ state.title }}</h2>
              <p class="mt-1 text-sm text-muted-foreground">{{ state.text }}</p>
              <p v-if="errorMessage" class="mt-2 text-sm text-destructive">{{ errorMessage }}</p>
            </div>
            <Button
              v-if="connection.allowed && !connection.connected"
              class="shrink-0"
              :disabled="busy"
              @click="runAction('connect')"
            >
              <Loader2 v-if="busy" class="mr-2 h-4 w-4 animate-spin" />
              <Plug v-else class="mr-2 h-4 w-4" /> Connect POS
            </Button>
          </div>

          <dl v-if="connection.connected" class="grid grid-cols-1 divide-y border-t sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div v-for="fact in facts" :key="fact.label" class="px-6 py-4">
              <dt class="text-xs text-muted-foreground">{{ fact.label }}</dt>
              <dd class="mt-0.5 truncate text-sm font-medium" :title="fact.title">{{ fact.value }}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <!-- Until the POS has called once: what to do, step by step -->
      <Card v-if="currentStep < STEPS.length">
        <CardContent class="p-6">
          <h2 class="font-semibold">How to connect</h2>
          <ol class="mt-4 space-y-5">
            <li
              v-for="(step, index) in STEPS"
              :key="step.title"
              class="flex gap-3"
              :aria-current="index === currentStep ? 'step' : undefined"
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                :class="
                  index < currentStep
                    ? 'bg-emerald-100 text-emerald-700'
                    : index === currentStep
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                "
              >
                <Check v-if="index < currentStep" class="h-4 w-4" aria-label="Done" />
                <template v-else>{{ index + 1 }}</template>
              </span>
              <div class="min-w-0 flex-1 pt-0.5" :class="{ 'text-muted-foreground': index !== currentStep }">
                <p class="text-sm font-medium">{{ step.title }}</p>
                <p class="mt-0.5 text-sm text-muted-foreground">{{ step.text }}</p>
                <div v-if="index === 2" class="mt-2 flex items-center gap-2">
                  <code class="min-w-0 break-all rounded-md bg-muted px-2 py-1 text-xs text-foreground">{{ API_BASE_URL }}</code>
                  <Button variant="ghost" size="sm" class="shrink-0" @click="copy(API_BASE_URL, 'pageAddress')">
                    <component :is="copied === 'pageAddress' ? Check : Copy" class="mr-1 h-4 w-4" />
                    {{ copied === 'pageAddress' ? 'Copied' : 'Copy address' }}
                  </Button>
                </div>
              </div>
            </li>
          </ol>
        </CardContent>
      </Card>

      <div class="grid gap-4 sm:grid-cols-3">
        <div v-for="benefit in BENEFITS" :key="benefit.title" class="rounded-xl border p-4">
          <component :is="benefit.icon" class="h-5 w-5 text-muted-foreground" />
          <p class="mt-3 text-sm font-medium">{{ benefit.title }}</p>
          <p class="mt-1 text-sm text-muted-foreground">{{ benefit.text }}</p>
        </div>
      </div>

      <Card v-if="connection.connected">
        <CardContent class="divide-y p-0">
          <div v-if="connection.allowed" class="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-sm font-medium">Make a new key</p>
              <p class="text-sm text-muted-foreground">If you lost the key or someone else saw it. The old key stops at once.</p>
            </div>
            <Button variant="outline" class="shrink-0" :disabled="busy" @click="pendingAction = 'newKey'">
              <KeyRound class="mr-2 h-4 w-4" /> New key
            </Button>
          </div>
          <div class="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-sm font-medium">Disconnect</p>
              <p class="text-sm text-muted-foreground">Stock and orders stop moving between your POS and Shop365.</p>
            </div>
            <Button
              variant="outline"
              class="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
              :disabled="busy"
              @click="pendingAction = 'disconnect'"
            >
              <Unplug class="mr-2 h-4 w-4" /> Disconnect
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>

    <AlertDialog
      :open="Boolean(pendingAction)"
      @update:open="(value) => !value && !busy && (pendingAction = null)"
    >
      <AlertDialogContent v-if="pendingAction">
        <AlertDialogHeader>
          <AlertDialogTitle>{{ CONFIRMS[pendingAction].title }}</AlertDialogTitle>
          <AlertDialogDescription>{{ CONFIRMS[pendingAction].text }}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel :disabled="busy">Cancel</AlertDialogCancel>
          <!-- A plain button: AlertDialogAction closes the dialog and clears the choice first. -->
          <Button :variant="CONFIRMS[pendingAction].variant" :disabled="busy" @click="runAction(pendingAction)">
            {{ CONFIRMS[pendingAction].label }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- The key is shown once, kept only in this page and cleared on close. -->
    <Dialog :open="Boolean(newKey)" @update:open="(value) => !value && (newKey = '')">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Your POS key</DialogTitle>
          <DialogDescription>
            Copy it now, it will not be shown again. In your POS open Settings, Online store, and
            enter this address and key.
          </DialogDescription>
        </DialogHeader>
        <div v-for="field in keyFields" :key="field.id" class="space-y-1">
          <p class="text-xs font-medium text-muted-foreground">{{ field.label }}</p>
          <div class="flex items-center gap-2 rounded-md border bg-muted py-1.5 pl-3 pr-1.5">
            <span class="min-w-0 flex-1 break-all font-mono text-sm">{{ field.value }}</span>
            <Button variant="outline" size="sm" class="shrink-0" @click="copy(field.value, field.id)">
              <component :is="copied === field.id ? Check : Copy" class="mr-1 h-4 w-4" />
              {{ copied === field.id ? 'Copied' : 'Copy' }}
            </Button>
          </div>
        </div>
        <Button class="w-full" @click="newKey = ''">Done, I saved the key</Button>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { toast } from 'vue3-toastify';
import {
  Boxes, Check, Clock, Copy, KeyRound, Loader2, MonitorSmartphone, Plug, PowerOff, ReceiptText,
  ShoppingCart, TriangleAlert, Unplug,
} from 'lucide-vue-next';
import { API_BASE_URL } from '@/config/api';
import { posConnectionApi } from '@/api/modules/pos-connection.api';
import { QUERY_KEYS } from '@/api/queries/query-keys';
import PageHeader from '@/components/dashboard/PageHeader.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const CONFIRMS = {
  newKey: {
    label: 'Make new key',
    variant: 'default',
    title: 'Make a new POS key?',
    text: 'The old key stops at once. Enter the new key in your POS to keep it connected.',
  },
  disconnect: {
    label: 'Disconnect',
    variant: 'destructive',
    title: 'Disconnect your POS?',
    text: 'Your POS key stops at once, and Shop365 no longer counts your stock: items stay on sale even when the shop runs out. You can connect again later with a new key.',
  },
};

const STEPS = [
  { title: 'Shop365 switches on POS for your shop', text: 'The Shop365 admin does this. Ask them if it is still off.' },
  { title: 'Make your key', text: 'Press Connect POS on this page. The key is shown once, so copy it.' },
  { title: 'Enter it in your POS', text: 'In the POS open Settings, Online store (Shop365), then enter this address and your key.' },
];

const BENEFITS = [
  { icon: Boxes, title: 'Stock stays right', text: 'What you sell at the till comes off Shop365 too.' },
  { icon: ShoppingCart, title: 'Orders at the till', text: 'Shop365 orders open in your POS to accept and pack.' },
  { icon: ReceiptText, title: 'One set of accounts', text: 'Online sales are recorded in the POS reports.' },
];

// A working POS calls about every 30 seconds.
const QUIET_AFTER_MS = 15 * 60 * 1000;
const REFRESH_MS = 15 * 1000;

const queryClient = useQueryClient();
const queryKey = QUERY_KEYS.OWN_POS_CONNECTION;

const connectionQuery = useQuery({
  queryKey,
  queryFn: () => posConnectionApi.own().then((response) => response.data.data),
  // Shows the POS as soon as it calls, and keeps "last seen" current.
  refetchInterval: (query) =>
    query.state.data?.allowed && query.state.data?.connected ? REFRESH_MS : false,
  staleTime: 0,
});

const connection = computed(() => connectionQuery.data.value);

const formatDate = (value) =>
  new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

// Moves with every refresh of the connection, so ages below stay current.
const now = computed(() => Math.max(connectionQuery.dataUpdatedAt.value, 0));
const quietMs = computed(() => now.value - new Date(connection.value?.last_seen_at ?? 0).getTime());

function ago(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

const LOOKS = {
  idle: { line: 'border-dashed border-border', circle: 'bg-muted text-muted-foreground' },
  waiting: { line: 'border-dashed border-amber-300', circle: 'bg-amber-100 text-amber-700' },
  live: { line: 'border-emerald-400', circle: 'bg-emerald-100 text-emerald-700' },
};

const state = computed(() => {
  const { allowed, connected, last_seen_at: lastSeen } = connection.value;
  if (!allowed) {
    return {
      ...LOOKS.idle,
      icon: PowerOff,
      title: 'POS is off for your shop',
      text: `Ask the Shop365 admin to switch it on.${connected ? ' Your key is kept and works again then.' : ''}`,
    };
  }
  if (!connected) {
    return { ...LOOKS.idle, icon: Unplug, title: 'Not connected yet', text: 'Shop365 has switched on POS for your shop. Make a key to start.' };
  }
  if (!lastSeen) {
    return { ...LOOKS.waiting, icon: Clock, title: 'Waiting for your POS', text: 'Enter the address and key in your POS. This page changes by itself when it connects.' };
  }
  if (quietMs.value > QUIET_AFTER_MS) {
    return { ...LOOKS.waiting, icon: TriangleAlert, title: 'Your POS is quiet', text: `Last seen ${ago(quietMs.value).toLowerCase()}. Check that the POS is running and has internet.` };
  }
  return { ...LOOKS.live, icon: Check, title: 'Connected and working', text: 'Stock and orders move between your POS and Shop365.' };
});

const currentStep = computed(() => {
  const { allowed, connected, last_seen_at: lastSeen } = connection.value;
  if (!allowed) return 0;
  if (!connected) return 1;
  return lastSeen ? STEPS.length : 2;
});

const facts = computed(() => {
  const { key_prefix: prefix, key_created_at: madeAt, last_seen_at: lastSeen } = connection.value;
  return [
    { label: 'Last seen', value: lastSeen ? ago(quietMs.value) : 'Never', title: lastSeen ? formatDate(lastSeen) : '' },
    { label: 'Key', value: `s365pos_${prefix}_…`, title: 'Only the start of the key is shown' },
    { label: 'Key made', value: madeAt ? formatDate(madeAt) : '–', title: '' },
  ];
});

const pendingAction = ref(null);
const busy = ref(false);
const errorMessage = ref('');
const newKey = ref('');
const copied = ref('');
const keyFields = computed(() => [
  { id: 'address', label: 'Shop365 address', value: API_BASE_URL },
  { id: 'key', label: 'Shop365 key', value: newKey.value },
]);

watch(newKey, () => {
  copied.value = '';
});
onUnmounted(() => {
  newKey.value = '';
});

async function runAction(action) {
  busy.value = true;
  errorMessage.value = '';
  try {
    const response = await posConnectionApi[action]();
    const data = response.data.data;
    // Connect and new key answer { connection, key }; the key never goes into the query cache.
    queryClient.setQueryData(queryKey, data.connection ?? data);
    if (data.key) newKey.value = data.key;
    toast.success(response.data.message);
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Something went wrong. Try again.';
    if (error.response?.status === 403 || error.response?.status === 409) {
      connectionQuery.refetch();
    }
  } finally {
    busy.value = false;
    pendingAction.value = null;
  }
}

async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = what;
  } catch {
    toast.error('Could not copy. Select the text and copy it by hand.');
  }
}
</script>
