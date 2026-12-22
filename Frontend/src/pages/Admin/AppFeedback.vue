<template>
  <div class="container mx-auto px-4 py-6">
    <PageHeader title="App Feedback" description="Complaints, problem reports and ideas sent from the Shop365 app. Your reply is sent to the customer as a notification." />

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
      <StatCard title="New" :value="counts.open" :icon="Inbox" description="waiting for a reply" :loading="isLoading" />
      <StatCard title="In progress" :value="counts.in_progress" :icon="Clock" description="being looked at" :loading="isLoading" />
      <StatCard title="Resolved" :value="counts.resolved" :icon="CheckCircle2" description="closed" :loading="isLoading" />
      <StatCard title="App rating" :value="rating.count ? `${rating.average} / 5` : '–'" :icon="Star"
        :description="rating.count ? `from ${rating.count} rating${rating.count === 1 ? '' : 's'}` : 'no ratings yet'" :loading="isLoading" />
    </div>

    <div class="mt-8 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h2 class="text-lg font-semibold">Messages</h2>
      <div class="flex flex-col sm:flex-row gap-2 sm:w-auto">
        <Select v-model="status" class="sm:w-44">
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem v-for="(info, key) in STATUSES" :key="key" :value="key">{{ info.label }}</SelectItem>
        </Select>
        <Select v-model="type" class="sm:w-44">
          <SelectItem value="all">All topics</SelectItem>
          <SelectItem v-for="(info, key) in TYPES" :key="key" :value="key">{{ info.label }}</SelectItem>
        </Select>
      </div>
    </div>

    <div v-if="isLoading" class="space-y-3">
      <Skeleton v-for="i in 3" :key="i" class="h-36 w-full rounded-xl" />
    </div>
    <div v-else-if="isError" class="flex items-center gap-3 text-sm">
      <span class="text-destructive">Could not load the feedback.</span>
      <Button variant="outline" size="sm" @click="refetch()">Try again</Button>
    </div>
    <EmptyState v-else-if="!items.length" title="No messages" :icon="MessagesSquare"
      :description="status === 'all' && type === 'all' ? 'When a customer sends feedback from the app, it shows up here.' : 'Nothing matches these filters.'" />

    <div v-else class="space-y-3">
      <Card v-for="item in items" :key="item.id" class="overflow-hidden">
        <CardContent class="p-4 sm:p-5">
          <div class="flex flex-wrap items-start gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" :class="TYPES[item.type]?.iconClass">
              <component :is="TYPES[item.type]?.icon || MessagesSquare" class="h-5 w-5" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <p class="font-semibold">{{ item.user?.name || "Deleted user" }}</p>
                <Badge variant="outline" :class="TYPES[item.type]?.badgeClass">{{ TYPES[item.type]?.label || item.type }}</Badge>
                <Badge variant="outline" :class="STATUSES[item.status]?.class">{{ STATUSES[item.status]?.label || item.status }}</Badge>
              </div>
              <p class="mt-0.5 text-xs text-muted-foreground">
                <span v-if="item.user?.phone_no">{{ item.user.phone_no }} · </span>
                {{ formatDate(item.createdAt) }}
                <span v-if="item.order_ref"> · Order #{{ item.order_ref }}</span>
              </p>
            </div>
            <Button size="sm" :variant="item.admin_reply ? 'outline' : 'default'" @click="openReply(item)">
              <Reply class="mr-1.5 h-4 w-4" />
              {{ item.admin_reply ? "Edit reply" : "Reply" }}
            </Button>
          </div>

          <div v-if="item.rating" class="mt-3 flex items-center gap-0.5" :aria-label="`${item.rating} out of 5 stars`">
            <Star v-for="n in 5" :key="n" class="h-4 w-4" :class="n <= item.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'" />
          </div>

          <p class="mt-3 whitespace-pre-line break-words text-sm leading-6">{{ item.message }}</p>

          <div v-if="item.photos.length" class="mt-3 flex flex-wrap gap-2">
            <a v-for="url in item.photos" :key="url" :href="url" target="_blank" rel="noopener noreferrer"
              class="block overflow-hidden rounded-lg border hover:opacity-80">
              <img :src="url" alt="Photo from the customer" class="h-20 w-20 object-cover" loading="lazy" />
            </a>
          </div>

          <div v-if="item.admin_reply" class="mt-4 rounded-lg border-l-4 border-amber-400 bg-amber-50 px-4 py-3 text-sm">
            <p class="text-xs font-semibold text-amber-900">
              Your reply<span v-if="item.replied_at" class="font-normal text-amber-800"> · {{ formatDate(item.replied_at) }}</span>
            </p>
            <p class="mt-1 whitespace-pre-line break-words text-amber-950">{{ item.admin_reply }}</p>
          </div>
        </CardContent>
      </Card>
    </div>

    <div v-if="lastPage > 1" class="mt-4 flex items-center justify-end gap-3 text-sm">
      <Button variant="outline" size="sm" :disabled="page <= 1" @click="page--">Previous</Button>
      <span>Page {{ page }} of {{ lastPage }}</span>
      <Button variant="outline" size="sm" :disabled="page >= lastPage" @click="page++">Next</Button>
    </div>

    <!-- Reply dialog -->
    <Dialog :open="!!editing" @update:open="(v) => !v && closeReply()">
      <DialogContent class="w-[calc(100%-2rem)] rounded-2xl sm:max-w-lg">
        <DialogTitle>Reply to {{ editing?.user?.name || "customer" }}</DialogTitle>
        <DialogDescription>The customer sees this in the app and gets a notification.</DialogDescription>

        <div v-if="editing" class="mt-2 max-h-32 overflow-y-auto rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground whitespace-pre-line break-words">
          {{ editing.message }}
        </div>

        <form class="mt-3 space-y-4" @submit.prevent="save">
          <div class="space-y-2">
            <Label for="feedback-reply">Reply</Label>
            <Textarea id="feedback-reply" v-model="form.admin_reply" rows="5" maxlength="1000"
              placeholder="e.g. Sorry about this. We have refunded Rs 200 to your account." />
            <p class="text-right text-xs text-muted-foreground">{{ form.admin_reply.length }}/1000</p>
          </div>
          <div class="space-y-2">
            <Label>Status</Label>
            <Select v-model="form.status">
              <SelectItem v-for="(info, key) in STATUSES" :key="key" :value="key">{{ info.label }}</SelectItem>
            </Select>
          </div>
          <div class="flex justify-end gap-2">
            <Button type="button" variant="outline" @click="closeReply">Cancel</Button>
            <Button type="submit" :disabled="saving || !changed">
              <Loader2 v-if="saving" class="mr-2 h-4 w-4 animate-spin" />
              {{ saving ? "Saving..." : "Save" }}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { feedbackApi } from "@/api/modules/feedback.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import PageHeader from "@/components/dashboard/PageHeader.vue";
import StatCard from "@/components/dashboard/StatCard.vue";
import EmptyState from "@/components/dashboard/EmptyState.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Bug, CheckCircle2, Clock, Heart, Inbox, Lightbulb, Loader2, MessageCircle, MessagesSquare, Reply, ShieldAlert, Star,
} from "lucide-vue-next";

// Same values as feedback.model.js on the server
const TYPES = {
  complaint: { label: "Complaint", icon: ShieldAlert, iconClass: "bg-red-100 text-red-600", badgeClass: "border-red-200 bg-red-50 text-red-700" },
  bug: { label: "App problem", icon: Bug, iconClass: "bg-blue-100 text-blue-600", badgeClass: "border-blue-200 bg-blue-50 text-blue-700" },
  suggestion: { label: "Suggestion", icon: Lightbulb, iconClass: "bg-amber-100 text-amber-700", badgeClass: "border-amber-200 bg-amber-50 text-amber-800" },
  praise: { label: "Compliment", icon: Heart, iconClass: "bg-emerald-100 text-emerald-600", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  other: { label: "Other", icon: MessageCircle, iconClass: "bg-slate-100 text-slate-600", badgeClass: "border-slate-200 bg-slate-50 text-slate-700" },
};
const STATUSES = {
  open: { label: "New", class: "border-amber-300 bg-amber-50 text-amber-800" },
  in_progress: { label: "In progress", class: "border-blue-300 bg-blue-50 text-blue-700" },
  resolved: { label: "Resolved", class: "border-emerald-300 bg-emerald-50 text-emerald-700" },
};

const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

// ---- list ----
const status = ref("all");
const type = ref("all");
const page = ref(1);
watch([status, type], () => (page.value = 1));
const params = computed(() => ({
  page: page.value,
  ...(status.value === "all" ? {} : { status: status.value }),
  ...(type.value === "all" ? {} : { type: type.value }),
}));

const { data, isLoading, isError, refetch } = useQuery({
  queryKey: computed(() => QUERY_KEYS.ADMIN_FEEDBACK(params.value)),
  queryFn: () => feedbackApi.getAll(params.value).then((r) => r.data.data),
  placeholderData: keepPreviousData,
  staleTime: 0,
});

const items = computed(() => (Array.isArray(data.value?.items) ? data.value.items : []));
const lastPage = computed(() => data.value?.last_page || 1);
const counts = computed(() => data.value?.counts || { open: 0, in_progress: 0, resolved: 0 });
const rating = computed(() => data.value?.rating || { average: 0, count: 0 });

// ---- reply ----
const queryClient = useQueryClient();
const editing = ref(null);
const form = reactive({ admin_reply: "", status: "open" });

const openReply = (item) => {
  editing.value = item;
  form.admin_reply = item.admin_reply || "";
  // Replying usually means the issue is being handled.
  form.status = item.status === "open" && !item.admin_reply ? "resolved" : item.status;
};
const closeReply = () => (editing.value = null);

const changed = computed(
  () => !!editing.value && (form.admin_reply.trim() !== (editing.value.admin_reply || "") || form.status !== editing.value.status)
);

const { mutate, isPending: saving } = useMutation({
  mutationFn: ({ id, body }) => feedbackApi.update(id, body),
  onSuccess: (_res, { body }) => {
    toast.success(body.admin_reply && body.admin_reply !== (editing.value?.admin_reply || "") ? "Reply sent to the customer" : "Saved");
    closeReply();
    queryClient.invalidateQueries({ queryKey: ["adminFeedback"] });
  },
  onError: (error) => {
    const errs = error.response?.data?.errors;
    toast.error((errs && Object.values(errs).flat()[0]) || error.response?.data?.message || "Could not save");
  },
});

const save = () => {
  if (!editing.value) return;
  mutate({ id: editing.value.id, body: { admin_reply: form.admin_reply.trim(), status: form.status } });
};
</script>
