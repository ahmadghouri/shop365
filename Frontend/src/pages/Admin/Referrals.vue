<template>
  <div class="container mx-auto px-4 py-6">
    <PageHeader title="Invite Rewards" description="Customers invite friends with a code. Both get a voucher, paid for by Shop365." />

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
      <StatCard title="Friends joined" :value="joined" :icon="Users" description="with an invite code" :loading="listLoading" />
      <StatCard title="Waiting" :value="stats.pending" :icon="Clock" description="no qualifying order yet" :loading="listLoading" />
      <StatCard title="Rewarded" :value="stats.rewarded" :icon="Gift" description="first order delivered" :loading="listLoading" />
      <StatCard title="Rewards given" :value="formatCurrency(stats.total_rewards)" :icon="Wallet" description="to inviters, as vouchers" :loading="listLoading" />
    </div>

    <!-- Settings -->
    <Card class="mt-6">
      <CardHeader>
        <CardTitle class="text-lg">Reward settings</CardTitle>
        <CardDescription>Changes apply to new invites. Friends who already joined keep the reward and minimum order they joined with.</CardDescription>
      </CardHeader>
      <CardContent>
        <Skeleton v-if="settingsLoading" class="h-48 w-full" />
        <div v-else-if="settingsFailed" class="flex items-center gap-3 text-sm">
          <span class="text-destructive">Could not load the settings.</span>
          <Button variant="outline" size="sm" @click="refetchSettings()">Try again</Button>
        </div>
        <form v-else class="space-y-5" @submit.prevent="save">
          <div class="flex items-center justify-between gap-4 rounded-lg border p-4">
            <div>
              <Label id="referral-enabled">Invite rewards are {{ form.enabled ? "on" : "off" }}</Label>
              <p class="mt-1 text-sm text-muted-foreground">
                When off, new codes are not accepted and no rewards are given. Vouchers already given still work.
              </p>
            </div>
            <Switch v-model:checked="form.enabled" aria-labelledby="referral-enabled" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div v-for="field in FIELDS" :key="field.key" class="space-y-2">
              <Label :for="field.key">{{ field.label }}</Label>
              <Input :id="field.key" v-model.number="form[field.key]" type="number" step="1" :min="field.min" :max="field.max" required />
              <p class="text-xs" :class="errors[field.key] ? 'text-destructive' : 'text-muted-foreground'">
                {{ errors[field.key]?.[0] || field.hint }}
              </p>
            </div>
          </div>

          <div class="flex justify-end">
            <Button type="submit" :disabled="saving || !changed">
              <Loader2 v-if="saving" class="w-4 h-4 mr-2 animate-spin" />
              {{ saving ? "Saving..." : "Save settings" }}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>

    <!-- Who invited whom -->
    <div class="mt-8 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h2 class="text-lg font-semibold">Who invited whom</h2>
      <Select v-model="status" class="sm:w-56">
        <SelectItem value="all">All</SelectItem>
        <SelectItem v-for="(info, key) in STATUSES" :key="key" :value="key">{{ info.label }}</SelectItem>
      </Select>
    </div>

    <Skeleton v-if="listLoading" class="h-64 w-full" />
    <div v-else-if="listFailed" class="flex items-center gap-3 text-sm">
      <span class="text-destructive">Could not load the invites.</span>
      <Button variant="outline" size="sm" @click="refetchList()">Try again</Button>
    </div>
    <EmptyState v-else-if="!rows.length" title="No invites" :icon="Gift"
      :description="status === 'all' ? 'When a friend signs up with an invite code, it shows up here.' : 'No invites with this status.'" />
    <Card v-else>
      <CardContent class="p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invited by</TableHead>
              <TableHead>Friend</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Status</TableHead>
              <TableHead class="text-right">Reward</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="row in rows" :key="row.id">
              <TableCell v-for="(person, i) in [row.referrer, row.friend]" :key="i" class="whitespace-nowrap">
                <template v-if="person">
                  <p class="font-medium">{{ person.name || "No name" }}</p>
                  <p class="text-xs text-muted-foreground">{{ person.phone_no }}</p>
                </template>
                <span v-else class="text-muted-foreground">Deleted user</span>
              </TableCell>
              <TableCell class="font-mono">{{ row.code }}</TableCell>
              <TableCell class="whitespace-nowrap">{{ formatDate(row.joined_at) }}</TableCell>
              <TableCell>
                <Badge variant="outline" class="whitespace-nowrap" :class="STATUSES[row.status].class">{{ STATUSES[row.status].label }}</Badge>
              </TableCell>
              <TableCell class="text-right whitespace-nowrap">
                {{ row.status === "rewarded" ? formatCurrency(row.reward_amount) : "–" }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <div v-if="lastPage > 1" class="mt-4 flex items-center justify-end gap-3 text-sm">
      <Button variant="outline" size="sm" :disabled="page <= 1" @click="page--">Previous</Button>
      <span>Page {{ page }} of {{ lastPage }}</span>
      <Button variant="outline" size="sm" :disabled="page >= lastPage" @click="page++">Next</Button>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { referralApi } from "@/api/modules/referral.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import PageHeader from "@/components/dashboard/PageHeader.vue";
import StatCard from "@/components/dashboard/StatCard.vue";
import EmptyState from "@/components/dashboard/EmptyState.vue";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, Gift, Loader2, Users, Wallet } from "lucide-vue-next";

// Limits match referral.validation.js on the server
const FIELDS = [
  { key: "reward_amount", label: "Reward for the inviter (Rs)", hint: "Given when the friend's first order is delivered.", min: 0, max: 100000 },
  { key: "friend_amount", label: "Discount for the friend (Rs)", hint: "Welcome voucher, given at signup.", min: 0, max: 100000 },
  { key: "min_order_amount", label: "Minimum order (Rs)", hint: "To earn the reward and to use the vouchers.", min: 0, max: 100000 },
  { key: "monthly_limit", label: "Rewards per customer, per month", hint: "After this, more invites earn nothing that month.", min: 0, max: 1000 },
  { key: "voucher_valid_days", label: "Voucher valid for (days)", hint: "Counted from the day it is given.", min: 1, max: 365 },
];
const STATUSES = {
  pending: { label: "Waiting for order", class: "border-amber-300 bg-amber-50 text-amber-800" },
  rewarded: { label: "Rewarded", class: "border-emerald-300 bg-emerald-50 text-emerald-700" },
  capped: { label: "Monthly limit reached", class: "border-slate-300 bg-slate-50 text-slate-700" },
};

const formatDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const formatCurrency = (n) => `Rs ${Number(n || 0).toLocaleString()}`;

// ---- settings ----
const queryClient = useQueryClient();
const {
  data: settings,
  isLoading: settingsLoading,
  isError: settingsFailed,
  refetch: refetchSettings,
} = useQuery({
  queryKey: QUERY_KEYS.REFERRAL_SETTINGS,
  queryFn: () => referralApi.getSettings().then((r) => r.data.data),
});

const KEYS = ["enabled", ...FIELDS.map((f) => f.key)];
const form = reactive({});
const errors = ref({});
watch(settings, (s) => s && KEYS.forEach((key) => (form[key] = s[key])), { immediate: true });
const changed = computed(() => KEYS.some((key) => form[key] !== settings.value?.[key]));

const { mutate: saveSettings, isPending: saving } = useMutation({
  mutationFn: (data) => referralApi.updateSettings(data),
  onSuccess: (response) => {
    queryClient.setQueryData(QUERY_KEYS.REFERRAL_SETTINGS, response.data.data);
    toast.success("Settings saved");
  },
  onError: (error) => {
    errors.value = error.response?.data?.errors || {};
    toast.error(error.response?.data?.message || "Could not save the settings");
  },
});
const save = () => {
  errors.value = {};
  saveSettings({ ...form });
};

// ---- list ----
const status = ref("all");
const page = ref(1);
watch(status, () => (page.value = 1));
const params = computed(() => ({
  page: page.value,
  ...(status.value === "all" ? {} : { status: status.value }),
}));
const {
  data: list,
  isLoading: listLoading,
  isError: listFailed,
  refetch: refetchList,
} = useQuery({
  queryKey: computed(() => QUERY_KEYS.ADMIN_REFERRALS(params.value)),
  queryFn: () => referralApi.getAll(params.value).then((r) => r.data.data),
  placeholderData: keepPreviousData,
  staleTime: 0,
});

const rows = computed(() => list.value?.referrals || []);
const lastPage = computed(() => list.value?.last_page || 1);
const stats = computed(() => list.value?.stats || { pending: 0, rewarded: 0, capped: 0, total_rewards: 0 });
const joined = computed(() => stats.value.pending + stats.value.rewarded + stats.value.capped);
</script>
