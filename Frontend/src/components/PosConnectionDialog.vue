<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>POS connection</DialogTitle>
        <DialogDescription>
          {{ businessName }}: when POS is on, this provider can connect its Grocery POS from its own
          dashboard. Switching it off stops the POS at once.
        </DialogDescription>
      </DialogHeader>

      <div v-if="connectionQuery.isLoading.value" class="space-y-2">
        <Skeleton class="h-5 w-32" />
        <Skeleton class="h-16 w-full" />
      </div>
      <p v-else-if="connectionQuery.isError.value" class="text-sm text-destructive">
        Could not load the POS connection.
      </p>
      <div v-else-if="connection" class="space-y-4">
        <div class="flex items-center justify-between gap-4 rounded-md border p-3">
          <div>
            <p class="text-sm font-medium">POS allowed</p>
            <p class="text-xs text-muted-foreground">
              {{ connection.allowed ? 'On' : 'Off' }}
            </p>
          </div>
          <Switch
            :checked="connection.allowed"
            :disabled="busy"
            aria-label="POS allowed"
            @update:checked="pendingAllowed = $event"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Badge :variant="connection.connected ? 'default' : 'secondary'">
            {{ connection.connected ? 'POS connected' : 'POS not connected' }}
          </Badge>
        </div>

        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <template v-for="row in detailRows" :key="row.label">
            <dt class="text-muted-foreground">{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </template>
        </dl>

        <p v-if="errorMessage" class="text-sm text-destructive">{{ errorMessage }}</p>
      </div>
    </DialogContent>
  </Dialog>

  <AlertDialog
    :open="pendingAllowed !== null"
    @update:open="(value) => !value && !busy && (pendingAllowed = null)"
  >
    <AlertDialogContent v-if="pendingAllowed !== null">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ pendingAllowed ? 'Switch POS on?' : 'Switch POS off?' }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            pendingAllowed
              ? 'The provider can connect its POS from its own dashboard. A key it already made works again.'
              : "The provider's POS stops at once. Its key is kept, so switching on again lets it work."
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="busy">Cancel</AlertDialogCancel>
        <!-- A plain button: AlertDialogAction closes the dialog and clears the choice first. -->
        <Button :disabled="busy" @click="saveAllowed(pendingAllowed)">
          {{ pendingAllowed ? 'Switch on' : 'Switch off' }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { toast } from 'vue3-toastify';
import { posConnectionApi } from '@/api/modules/pos-connection.api';
import { QUERY_KEYS } from '@/api/queries/query-keys';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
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

const props = defineProps({
  open: { type: Boolean, default: false },
  businessId: { type: String, default: '' },
  businessName: { type: String, default: '' },
});
const emit = defineEmits(['update:open']);

const queryClient = useQueryClient();
const queryKey = computed(() => QUERY_KEYS.POS_CONNECTION(props.businessId));

const connectionQuery = useQuery({
  queryKey,
  queryFn: () => posConnectionApi.get(props.businessId).then((response) => response.data.data),
  enabled: computed(() => props.open && Boolean(props.businessId)),
});

const connection = computed(() => connectionQuery.data.value);

const formatDate = (value) => (value ? new Date(value).toLocaleString() : null);

const detailRows = computed(() => {
  const c = connection.value;
  if (!c) return [];
  return [
    { label: 'Switched on by', value: c.allowed_by?.name || null },
    { label: 'Switched on at', value: formatDate(c.allowed_at) },
    { label: 'Switched off at', value: c.allowed ? null : formatDate(c.disallowed_at) },
    { label: 'Key made', value: formatDate(c.key_created_at) },
    { label: 'Last seen', value: formatDate(c.last_seen_at) || 'Never' },
  ].filter((row) => row.value);
});

const pendingAllowed = ref(null);
const busy = ref(false);
const errorMessage = ref('');

watch(
  () => props.open,
  (open) => {
    if (!open) errorMessage.value = '';
  }
);

async function saveAllowed(allowed) {
  busy.value = true;
  errorMessage.value = '';
  try {
    const response = await posConnectionApi.setAllowed(props.businessId, allowed);
    queryClient.setQueryData(queryKey.value, response.data.data);
    toast.success(response.data.message);
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Something went wrong. Try again.';
  } finally {
    busy.value = false;
    pendingAllowed.value = null;
  }
}
</script>
