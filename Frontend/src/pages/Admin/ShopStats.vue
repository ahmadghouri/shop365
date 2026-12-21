<template>
  <div class="container mx-auto px-4 py-6">
    <PageHeader title="Business Statistics" description="View sales data across all businesses" />

    <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      <Card v-for="i in 3" :key="i">
        <CardHeader>
          <Skeleton class="h-6 w-2/3" />
        </CardHeader>
        <CardContent>
          <Skeleton class="h-4 w-1/2 mb-2" />
          <Skeleton class="h-4 w-1/3" />
        </CardContent>
      </Card>
    </div>

    <template v-else>
      <!-- Summary stats -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <StatCard title="Total Revenue" :value="`PKR ${totals.revenue.toLocaleString()}`" :icon="DollarSign" description="selected period" />
        <StatCard title="Total Orders" :value="totals.orders" :icon="ShoppingCart" description="selected period" />
        <StatCard title="Businesses" :value="businesses.length" :icon="Store" description="with activity" />
        <StatCard title="Avg. Order Value" :value="`PKR ${totals.avgOrder.toLocaleString()}`" :icon="TrendingUp" description="per order" />
      </div>

      <!-- Filters + search -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-3 mt-6 mb-6">
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="filter in filters"
            :key="filter.value"
            size="sm"
            :variant="selectedFilter === filter.value ? 'default' : 'outline'"
            @click="applyFilter(filter.value)"
          >
            {{ filter.label }}
          </Button>
        </div>
        <div class="relative sm:ml-auto sm:w-64">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input v-model="searchQuery" placeholder="Search businesses…" class="pl-9" />
        </div>
      </div>

      <EmptyState
        v-if="filteredBusinesses.length === 0"
        title="No Data"
        :description="searchQuery ? 'No businesses match your search.' : 'No sales data available for this period.'"
        :icon="BarChart3"
      />

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card
          v-for="business in filteredBusinesses"
          :key="business.id"
          class="group cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-md hover:-translate-y-0.5"
          @click="showBusinessOrders(business)"
        >
          <CardHeader class="pb-3">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Store class="h-5 w-5" />
              </div>
              <CardTitle class="truncate">{{ business.name }}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div class="rounded-xl bg-muted/40 p-4 mb-3">
              <p class="text-xs text-muted-foreground">Total Revenue</p>
              <p class="text-2xl font-bold">PKR {{ (business.total_revenue || 0).toLocaleString() }}</p>
            </div>
            <div class="flex items-center justify-between text-sm">
              <span class="text-muted-foreground flex items-center gap-2">
                <ShoppingCart class="w-4 h-4" />
                Orders
              </span>
              <span class="font-semibold">{{ business.total_orders || 0 }}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </template>

    <ShopOrdersDialog v-model:open="showModal" :business="selectedBusiness" :filter="selectedFilter" />
  </div>
</template>

<script setup>
import { businessApi } from "@/api/modules/business.api";
import { ref, computed } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import PageHeader from "@/components/dashboard/PageHeader.vue";
import ShopOrdersDialog from "@/components/dashboard/ShopOrdersDialog.vue";
import StatCard from "@/components/dashboard/StatCard.vue";
import EmptyState from "@/components/dashboard/EmptyState.vue";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ShoppingCart, DollarSign, BarChart3, Store, TrendingUp, Search } from "lucide-vue-next";

const selectedFilter = ref("all");
const showModal = ref(false);
const searchQuery = ref("");
const selectedBusiness = ref(null);

const filters = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last Week" },
  { value: "month", label: "Last Month" },
];

const { data: statsData, isLoading: loading, refetch } = useQuery({
  queryKey: computed(() => [...QUERY_KEYS.BUSINESS_STATS, selectedFilter.value]),
  queryFn: async () => {
    const response = await businessApi.getStats({ filter: selectedFilter.value });
    return response.data.data;
  },
});

const businesses = computed(() => statsData.value ?? []);

const filteredBusinesses = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return businesses.value;
  return businesses.value.filter((b) => (b.name || "").toLowerCase().includes(q));
});

const totals = computed(() => {
  const list = businesses.value;
  const revenue = list.reduce((s, b) => s + Number(b.total_revenue || 0), 0);
  const orders = list.reduce((s, b) => s + Number(b.total_orders || 0), 0);
  return {
    revenue,
    orders,
    avgOrder: orders > 0 ? Math.round(revenue / orders) : 0,
  };
});

const applyFilter = (filter) => {
  selectedFilter.value = filter;
};

const showBusinessOrders = (business) => {
  selectedBusiness.value = business;
  showModal.value = true;
};
</script>

