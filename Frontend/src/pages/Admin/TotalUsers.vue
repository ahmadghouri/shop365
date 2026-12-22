<template>
  <div class="container mx-auto px-4 py-6">
    <PageHeader title="All Users" description="Every customer registered on Shop365">
      <template #actions>
        <Button variant="outline" @click="router.push('/admin/users')">
          <UserPlus class="w-4 h-4 mr-2" />
          Today's users
        </Button>
        <Button variant="outline" :disabled="isFetching" @click="refetch()">
          <RefreshCw class="w-4 h-4 mr-2" :class="{ 'animate-spin': isFetching }" />
          Refresh
        </Button>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
      <StatCard class="col-span-2 sm:col-span-1" title="Total users" :value="formatNumber(data?.total_users_count)" :icon="Users" description="registered customers" :loading="isLoading" />
      <StatCard title="New today" :value="formatNumber(data?.today_users_count)" :icon="UserPlus" description="joined since midnight" :loading="isLoading" />
      <StatCard title="Have ordered" :value="formatNumber(data?.users_with_orders_count)" :icon="ShoppingBag" :description="orderedShare" :loading="isLoading" />
    </div>

    <div class="mt-6 mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="relative flex-1">
        <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input v-model="searchText" placeholder="Search all users by name or phone…" aria-label="Search users" class="pl-9 pr-9" />
        <button v-if="searchText" type="button" aria-label="Clear search"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" @click="searchText = ''">
          <X class="h-4 w-4" />
        </button>
      </div>
      <Select v-model="sort" class="sm:w-52">
        <SelectItem v-for="option in SORTS" :key="option.value" :value="option.value">{{ option.label }}</SelectItem>
      </Select>
    </div>

    <Skeleton v-if="isLoading" class="h-96 w-full" />
    <div v-else-if="isError" class="flex items-center gap-3 text-sm">
      <span class="text-destructive">Could not load the users.</span>
      <Button variant="outline" size="sm" @click="refetch()">Try again</Button>
    </div>
    <EmptyState v-else-if="!users.length" :title="search ? 'No match' : 'No users yet'" :icon="Users"
      :description="search ? `No user has “${search}” in the name or phone number.` : 'Customers show up here when they sign up.'" />

    <Card v-else class="transition-opacity" :class="{ 'opacity-60': isPlaceholderData }">
      <!-- Table from tablet size up -->
      <CardContent class="hidden md:block p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead class="text-right">Orders</TableHead>
              <TableHead class="w-12"><span class="sr-only">Delete</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="user in users" :key="user.id">
              <TableCell>
                <div class="flex items-center gap-3">
                  <Avatar class="h-9 w-9 shrink-0">
                    <AvatarFallback class="bg-primary/10 text-primary text-xs font-semibold">{{ initials(user.name) }}</AvatarFallback>
                  </Avatar>
                  <span class="font-medium">{{ user.name || "No name" }}</span>
                </div>
              </TableCell>
              <TableCell class="whitespace-nowrap tabular-nums">{{ user.phone_no }}</TableCell>
              <TableCell class="max-w-64 truncate text-muted-foreground" :title="addressOf(user)">{{ addressOf(user) || "–" }}</TableCell>
              <TableCell class="whitespace-nowrap text-muted-foreground">{{ formatDate(user.created_at) }}</TableCell>
              <TableCell class="text-right">
                <Badge :variant="user.orders_count ? 'default' : 'secondary'" class="tabular-nums">{{ user.orders_count }}</Badge>
              </TableCell>
              <TableCell>
                <Button variant="ghost" size="icon" class="text-muted-foreground hover:text-destructive"
                  :aria-label="`Delete ${user.name || user.phone_no}`" @click="askDelete(user)">
                  <Trash2 class="w-4 h-4" />
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>

      <!-- List on phones -->
      <CardContent class="md:hidden p-0 divide-y">
        <div v-for="user in users" :key="user.id" class="flex items-center gap-3 p-4">
          <Avatar class="h-10 w-10 shrink-0">
            <AvatarFallback class="bg-primary/10 text-primary text-sm font-semibold">{{ initials(user.name) }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium">{{ user.name || "No name" }}</p>
            <p class="text-sm text-muted-foreground tabular-nums">{{ user.phone_no }}</p>
            <p class="text-xs text-muted-foreground">
              Joined {{ formatDate(user.created_at) }} · {{ user.orders_count }} {{ user.orders_count === 1 ? "order" : "orders" }}
            </p>
          </div>
          <Button variant="ghost" size="icon" class="shrink-0 text-muted-foreground hover:text-destructive"
            :aria-label="`Delete ${user.name || user.phone_no}`" @click="askDelete(user)">
            <Trash2 class="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>

    <div v-if="users.length" class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span class="text-muted-foreground">
        Showing {{ data.users.from }} to {{ data.users.to }} of {{ formatNumber(data.users.total) }}
      </span>
      <div v-if="lastPage > 1" class="flex items-center gap-3">
        <Button variant="outline" size="sm" :disabled="page <= 1" @click="page--">Previous</Button>
        <span>Page {{ page }} of {{ lastPage }}</span>
        <Button variant="outline" size="sm" :disabled="page >= lastPage" @click="page++">Next</Button>
      </div>
    </div>

    <AlertDialog v-model:open="confirmOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {{ selected?.name || selected?.phone_no }}?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes the account ({{ selected?.phone_no }}), the cart
            <template v-if="selected?.orders_count">and all {{ selected.orders_count }} of their orders, which also changes the shops' sales figures</template><template v-else>and any orders</template>.
            It cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction class="bg-destructive text-destructive-foreground hover:bg-destructive/90" @click="deleteUser(selected.id)">
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { userApi } from "@/api/modules/user.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import PageHeader from "@/components/dashboard/PageHeader.vue";
import StatCard from "@/components/dashboard/StatCard.vue";
import EmptyState from "@/components/dashboard/EmptyState.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { RefreshCw, Search, ShoppingBag, Trash2, UserPlus, Users, X } from "lucide-vue-next";

// Values match USER_SORTS in user.controller.js on the server
const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "orders_desc", label: "Most orders first" },
  { value: "orders_asc", label: "Fewest orders first" },
];

const router = useRouter();

const formatNumber = (n) => Number(n || 0).toLocaleString();
const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";
const initials = (name) =>
  (name || "").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "?";
const addressOf = (user) => user.household_id?.address || user.address || "";

// ---- list ----
const searchText = ref("");
const search = ref("");
const sort = ref("newest");
const page = ref(1);

// Ask the server only once typing stops.
let searchTimer;
watch(searchText, (text) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    search.value = text.trim();
  }, 300);
});
onUnmounted(() => clearTimeout(searchTimer));
watch([search, sort], () => (page.value = 1));

const params = computed(() => ({
  page: page.value,
  sort: sort.value,
  ...(search.value ? { search: search.value } : {}),
}));
const { data, isLoading, isError, isFetching, isPlaceholderData, refetch } = useQuery({
  queryKey: computed(() => QUERY_KEYS.ADMIN_USERS(params.value)),
  queryFn: () => userApi.getAll(params.value).then((r) => r.data),
  placeholderData: keepPreviousData,
  staleTime: 0,
});

const users = computed(() => data.value?.users.data || []);
const lastPage = computed(() => data.value?.users.last_page || 1);
// Deleting the last user of the last page leaves that page empty: step back.
watch(lastPage, (last) => {
  if (page.value > last) page.value = last;
});
const orderedShare = computed(() => {
  const total = data.value?.total_users_count;
  return total ? `${Math.round((data.value.users_with_orders_count / total) * 100)}% of all users` : "at least one order";
});

// ---- delete ----
const queryClient = useQueryClient();
const confirmOpen = ref(false);
const selected = ref(null);
const askDelete = (user) => {
  selected.value = user;
  confirmOpen.value = true;
};
const { mutate: deleteUser } = useMutation({
  mutationFn: (id) => userApi.delete(id),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    toast.success("User deleted");
  },
  onError: (error) => toast.error(error.response?.data?.message || "Could not delete the user"),
});
</script>
