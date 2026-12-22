<template>
  <!-- Shop / provider page — same flow as the mobile app's ProviderDetailPage:
       shop card (rating, ETA, open/closed, discount) + delivery info, category chips,
       product grid, and a reviews view. -->
  <ProfileShell wide>
    <button type="button" class="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 hover:text-amber-800" @click="goBack">
      <ArrowLeft :size="17" />
      Back
    </button>

    <!-- Loading -->
    <template v-if="isLoading">
      <div class="h-[188px] animate-pulse rounded-[28px] bg-[#1D1D1D]/90"></div>
      <div class="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        <div v-for="i in 8" :key="i" class="glass-card h-[260px] animate-pulse rounded-3xl"></div>
      </div>
    </template>

    <!-- Error -->
    <div v-else-if="isError || !shop" class="flex flex-col items-center px-6 pt-6 text-center">
      <EmptyArt :icon="Store" />
      <p class="mt-7 text-xl font-bold text-slate-950">Shop not available</p>
      <p class="mt-2 max-w-[320px] text-sm text-slate-500">We couldn't load this shop right now.</p>
      <button type="button" class="acc-grad mt-6 h-11 px-6 text-sm" @click="refetch()">Try again</button>
    </div>

    <template v-else>
      <!-- Shop header -->
      <section class="relative overflow-hidden rounded-[28px] bg-[#1D1D1D] p-5 text-white sm:p-7">
        <div class="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl"></div>
        <div class="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div class="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
            <div class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-amber-400 sm:h-24 sm:w-24">
              <img v-if="logo && !logoFailed" :src="logo" :alt="shop.name" class="h-full w-full object-cover" @error="logoFailed = true" />
              <span v-else class="text-3xl font-bold text-slate-900">{{ shop.name?.[0]?.toUpperCase() || "S" }}</span>
            </div>
            <div class="min-w-0">
              <h1 class="truncate text-2xl font-bold sm:text-3xl">{{ shop.name }}</h1>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                <span
                  v-for="t in (categories.length ? categories.slice(0, 4) : [shop.type]).filter(Boolean)"
                  :key="t"
                  class="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium capitalize text-amber-200"
                >{{ t }}</span>
              </div>
              <div class="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <button type="button" class="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 transition hover:bg-white/20" @click="tab = 'reviews'">
                  <Star :size="13" color="#FACC15" fill="#FACC15" />
                  {{ rating > 0 ? rating.toFixed(1) : "New" }}
                  <span class="font-normal text-slate-400">({{ shop.reviews_count || 0 }})</span>
                </button>
                <span v-if="eta" class="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1">
                  <Zap :size="12" color="#FACC15" fill="#F59E0B" />
                  {{ eta }}
                </span>
                <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1" :class="isOpen ? 'bg-emerald-500' : 'bg-red-500'">
                  <span class="h-1.5 w-1.5 rounded-full" :class="isOpen ? 'bg-emerald-100' : 'bg-red-100'"></span>
                  {{ isOpen ? "Open now" : "Closed" }}
                </span>
                <span v-if="shop.discount > 0" class="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-slate-900">
                  <BadgePercent :size="13" />
                  {{ shop.discount }}% OFF
                </span>
              </div>
            </div>
          </div>

          <!-- Delivery info -->
          <div class="grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-white/5 py-3 ring-1 ring-white/10 lg:w-[400px]">
            <div v-for="i in info" :key="i.label" class="flex flex-col items-center px-2 text-center">
              <component :is="i.icon" :size="17" class="text-amber-300" />
              <span class="mt-1.5 text-sm font-semibold leading-tight">{{ i.value }}</span>
              <span class="mt-0.5 text-[11px] text-slate-400">{{ i.label }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Tabs -->
      <div class="mt-6 flex items-center gap-2">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          class="h-10 rounded-full px-5 text-sm font-semibold transition"
          :class="tab === t.key ? 'bg-slate-900 text-white' : 'bg-white/70 text-slate-600 hover:bg-white'"
          @click="tab = t.key"
        >
          {{ t.label }}
          <span class="ml-1 font-normal" :class="tab === t.key ? 'text-slate-300' : 'text-slate-400'">{{ t.key === "products" ? productCount.toLocaleString() : shop.reviews_count || 0 }}</span>
        </button>
      </div>

      <!-- ============ Products ============ -->
      <template v-if="tab === 'products'">
        <div class="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <label class="relative block lg:w-80 lg:shrink-0">
            <Search :size="17" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model.trim="search"
              type="search"
              :placeholder="`Search in ${shop.name}`"
              class="h-11 w-full rounded-full border border-slate-200 bg-white/90 pl-11 pr-4 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
            />
          </label>
          <div v-if="categories.length > 1" class="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:pb-0">
            <button
              v-for="c in ['All', ...categories]"
              :key="c"
              type="button"
              class="h-9 shrink-0 rounded-full px-4 text-sm font-medium capitalize transition"
              :class="category === c ? 'bg-amber-400 text-slate-900 shadow-sm' : 'bg-white/70 text-slate-600 hover:bg-white'"
              @click="category = c"
            >{{ c }}</button>
          </div>
        </div>

        <div v-if="productsLoading" class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          <div v-for="i in 8" :key="i" class="glass-card h-[230px] animate-pulse rounded-xl"></div>
        </div>

        <div v-else-if="visible.length" class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          <ProductCard
            v-for="p in visible"
            :key="p.id"
            :name="p.title"
            :store="p.options || p.type"
            :image="p.image"
            :price="p.price"
            :original-price="p.old"
            :discount="p.discount"
            :discount-type="p.discountType"
            :from="p.from"
            addable
            :sold-out="p.soldOut"
            :closed="closedText"
            :busy="adding === p.id"
            :added="justAdded === p.id"
            @open="openProduct(p)"
            @add="quickAdd(p, $event)"
            @closed="tellClosed"
          />
        </div>

        <!-- Next page loads when this comes near the screen -->
        <div v-if="visible.length" ref="loadMoreEl" class="flex h-16 items-center justify-center text-sm text-slate-500">
          <span v-if="isFetchingNextPage" class="inline-flex items-center gap-2">
            <span class="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent"></span>
            Loading more…
          </span>
          <span v-else-if="!hasNextPage && productCount > PAGE_SIZE" class="text-xs text-slate-400">That's everything</span>
        </div>

        <div v-if="!productsLoading && !visible.length" class="flex flex-col items-center px-6 py-14 text-center">
          <EmptyArt :icon="PackageOpen" />
          <p class="mt-6 text-lg font-bold text-slate-950">
            {{ productsError ? "Couldn't load products" : filtering ? "No matching products" : "No products yet" }}
          </p>
          <p class="mt-1 text-sm text-slate-500">
            {{ productsError ? "Please try again." : filtering ? "Try another search or category." : "This shop hasn't added any products yet." }}
          </p>
          <button v-if="search || category !== 'All'" type="button" class="mt-5 h-10 rounded-full bg-white/80 px-5 text-sm font-semibold text-slate-700" @click="search = ''; category = 'All'">
            Clear filters
          </button>
        </div>
      </template>

      <!-- ============ Reviews ============ -->
      <section v-else class="mt-5 grid gap-5 lg:grid-cols-[300px_1fr] lg:items-start">
        <div class="glass-card rounded-3xl p-6 lg:sticky lg:top-24">
          <p class="text-5xl font-bold text-amber-600">{{ rating.toFixed(1) }}</p>
          <div class="mt-2 flex gap-0.5">
            <Star v-for="n in 5" :key="n" :size="20" color="#EAB308" :fill="n <= Math.round(rating) ? '#EAB308' : 'transparent'" />
          </div>
          <p class="mt-2 text-sm text-slate-500">{{ shop.reviews_count || 0 }} {{ shop.reviews_count === 1 ? "review" : "reviews" }}</p>
          <div v-if="reviews.length" class="mt-5 space-y-1.5">
            <div v-for="b in breakdown" :key="b.star" class="flex items-center gap-2 text-xs text-slate-500">
              <span class="w-3">{{ b.star }}</span>
              <Star :size="11" color="#EAB308" fill="#EAB308" />
              <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-100">
                <span class="block h-full rounded-full bg-amber-400" :style="{ width: `${b.pct}%` }"></span>
              </span>
              <span class="w-6 text-right">{{ b.count }}</span>
            </div>
          </div>
        </div>

        <div>
          <div v-if="!isLoggedIn" class="glass-card rounded-3xl p-8 text-center">
            <p class="font-semibold text-slate-900">Log in to read reviews</p>
            <p class="mt-1 text-sm text-slate-500">See what other customers say about {{ shop.name }}.</p>
            <router-link :to="{ path: '/login', query: { redirect: $route.fullPath } }" class="acc-grad mt-5 inline-flex h-11 px-6 text-sm">Log in</router-link>
          </div>
          <div v-else-if="reviewsLoading" class="space-y-3">
            <div v-for="i in 3" :key="i" class="glass-card h-28 animate-pulse rounded-3xl"></div>
          </div>
          <div v-else-if="!reviews.length" class="glass-card flex flex-col items-center rounded-3xl p-10 text-center">
            <MessageSquare :size="28" color="#EAB308" />
            <p class="mt-3 font-semibold text-slate-900">No reviews yet</p>
            <p class="mt-1 text-sm text-slate-500">Be the first to review after ordering.</p>
          </div>
          <div v-else class="space-y-3">
            <article v-for="r in reviews" :key="r._id" class="glass-card rounded-3xl p-5">
              <div class="flex items-start gap-3">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold" :class="avatarTone(r.user_id?.name)">
                  {{ (r.user_id?.name || "C").trim()[0]?.toUpperCase() }}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <p class="truncate text-sm font-semibold text-slate-900">{{ r.user_id?.name || "Customer" }}</p>
                    <p class="shrink-0 text-xs text-slate-400">{{ dateLabel(r.createdAt) }}</p>
                  </div>
                  <div class="mt-1 flex gap-0.5">
                    <Star v-for="n in 5" :key="n" :size="13" color="#EAB308" :fill="n <= r.rating ? '#EAB308' : 'transparent'" />
                  </div>
                  <p v-if="r.comments" class="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{{ r.comments }}</p>
                  <div v-if="r.reply" class="mt-3 rounded-2xl bg-amber-50/80 p-3">
                    <p class="text-[11px] font-semibold text-amber-700">Reply from {{ shop.name }}</p>
                    <p class="mt-0.5 text-sm leading-5 text-slate-600">{{ r.reply }}</p>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    </template>

    <QuickAddSheet
      :product="choosing"
      :shop="shopRef"
      @close="choosing = null"
      @added="markAdded"
    />
  </ProfileShell>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/vue-query";
import { useIntersectionObserver } from "@vueuse/core";
import { toast } from "vue3-toastify";
import {
  ArrowLeft, BadgePercent, Bike, Clock, MessageSquare, PackageOpen, Search,
  ShoppingBag, Star, Store, Zap,
} from "lucide-vue-next";
import EmptyArt from "@/components/EmptyArt.vue";
import QuickAddSheet from "@/components/home/QuickAddSheet.vue";
import ProductCard from "@/components/home/ProductCard.vue";
import { isSoldOut } from "@/lib/stock";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { businessApi, shopImage } from "@/api/modules/business.api";
import { reviewApi } from "@/api/modules/review.api";
import { listProductImage } from "@/api/modules/monthly-list.api";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/stores/authStore";

const route = useRoute();
const router = useRouter();
const cartStore = useCartStore();
const authStore = useAuthStore();
const isLoggedIn = computed(() => authStore.isAuthenticated);

const shopId = computed(() => String(route.params.id));
const { data: shop, isLoading, isError, refetch } = useQuery({
  queryKey: computed(() => ["shop", shopId.value]),
  // Shop info only — products come page by page from the catalog below.
  queryFn: () => businessApi.getById(shopId.value, { products: 0 }).then((r) => r.data.data),
});

const TABS = [
  { key: "products", label: "Products" },
  { key: "reviews", label: "Reviews" },
];
const tab = ref(route.query.tab === "reviews" ? "reviews" : "products");

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();
const logo = computed(() => shopImage(shop.value));
const logoFailed = ref(false);
const rating = computed(() => Number(shop.value?.reviews_avg_rating || 0));

// ---- header info (same rules as the mobile ProviderBanner / ProviderInfoCard) ----
const toMinutes = (t) => {
  const [h, m] = String(t || "").split(":").map(Number);
  return Number.isNaN(h) ? null : h * 60 + (Number.isNaN(m) ? 0 : m);
};
const isOpen = computed(() => {
  // "Close shop now" from the shop panel wins over the opening hours.
  if (shop.value?.is_closed) return false;
  const o = toMinutes(shop.value?.opening_time);
  const c = toMinutes(shop.value?.closing_time);
  if (o === null || c === null) return true;
  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  return o <= c ? now >= o && now < c : now >= o || now < c;
});
/** Short reason on product cards while the shop is closed ("" when open). */
const closedText = computed(() => {
  if (!shop.value || isOpen.value) return "";
  if (shop.value.is_closed) return "Closed for now";
  const opens = time12(shop.value.opening_time);
  return opens ? `Opens ${opens}` : "Closed for now";
});
const tellClosed = () => {
  toast.info(`${shop.value?.name || "This shop"} is closed right now. ${closedText.value === "Closed for now" ? "Please come back later." : closedText.value + "."}`);
};
const time12 = (t) => {
  const mins = toMinutes(t);
  if (mins === null) return "";
  const h = Math.floor(mins / 60);
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
const eta = computed(() => {
  const raw = String(shop.value?.delivery_time ?? "").trim();
  return raw && !/\bmin/i.test(raw) ? `${raw} min` : raw;
});
const info = computed(() => {
  const s = shop.value || {};
  const open = time12(s.opening_time);
  const close = time12(s.closing_time);
  return [
    { label: "Delivery", value: s.delivery_fee ? `Rs ${fmt(s.delivery_fee)}` : "Free", icon: Bike },
    { label: "Min. order", value: s.minimum_order ? `Rs ${fmt(s.minimum_order)}` : "None", icon: ShoppingBag },
    { label: "Timing", value: open && close ? `${open} – ${close}` : "All day", icon: Clock },
  ];
});

// ---- products: 20 at a time, search + category filtered on the server ----
const PAGE_SIZE = 20;
const search = ref("");
const category = ref("All");
const debouncedSearch = ref("");
let searchTimer = null;
watch(search, (q) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => (debouncedSearch.value = q), 350);
});
onBeforeUnmount(() => clearTimeout(searchTimer));

const {
  data: catalog,
  isLoading: productsLoading,
  isError: productsError,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
} = useInfiniteQuery({
  queryKey: computed(() => ["shop-catalog", shopId.value, category.value, debouncedSearch.value]),
  queryFn: ({ pageParam }) =>
    businessApi
      .getCatalog(shopId.value, {
        page: pageParam,
        per_page: PAGE_SIZE,
        type: category.value === "All" ? undefined : category.value,
        search: debouncedSearch.value || undefined,
      })
      .then((r) => r.data.data),
  initialPageParam: 1,
  getNextPageParam: (last) => (last?.pagination?.has_more ? last.pagination.page + 1 : undefined),
  placeholderData: keepPreviousData,
});

// Load the next page when the bottom of the grid scrolls into view.
const loadMoreEl = ref(null);
useIntersectionObserver(
  loadMoreEl,
  ([entry]) => {
    if (entry?.isIntersecting && hasNextPage.value && !isFetchingNextPage.value) fetchNextPage();
  },
  { rootMargin: "600px" }
);

const firstPage = computed(() => catalog.value?.pages?.[0]);
const filtering = computed(() => !!debouncedSearch.value || category.value !== "All");
// Shop's total product count (remembered from the unfiltered list).
const allTotal = ref(null);
watch(firstPage, (pg) => {
  if (pg && !filtering.value) allTotal.value = pg.pagination?.total ?? 0;
});
watch(shopId, () => {
  allTotal.value = null;
  search.value = debouncedSearch.value = "";
  category.value = "All";
});
const productCount = computed(() => allTotal.value ?? firstPage.value?.pagination?.total ?? 0);

const products = computed(() =>
  (catalog.value?.pages || []).flatMap((pg) => pg.products || []).map((p) => {
    const sizes = p.sizes || [];
    const sizePrices = sizes.map((s) => Number(s.price) || 0).filter((n) => n > 0);
    const base = sizePrices.length ? Math.min(...sizePrices) : Number(p.price) || 0;
    const d = Number(p.discount) || 0;
    const price = d ? Math.max(0, p.discount_type === "flat" ? base - d : base - (base * d) / 100) : base;
    return {
      raw: p,
      id: String(p.id || p._id),
      title: p.title,
      type: String(p.type || "").trim(),
      image: listProductImage(p),
      price,
      old: price < base ? base : 0,
      discount: d,
      discountType: p.discount_type === "flat" ? "flat" : "percentage",
      from: sizes.length > 1,
      options: sizes.length ? sizes.map((s) => s.name).filter(Boolean).join(" · ") : "",
      needsChoice: sizes.length > 0 || (p.extras || []).length > 0,
      soldOut: isSoldOut(p),
    };
  })
);
// The shop's product types (for the chips) come with every page.
const categories = computed(() => firstPage.value?.types || []);
const visible = products;
const openProduct = (p) => router.push({ name: "ProductDetailsPage", params: { id: p.id }, query: { business_id: shopId.value } });

// ---- quick add (products with sizes/extras open the size popup first) ----
const adding = ref("");
const justAdded = ref("");
const choosing = ref(null); // raw product shown in the size popup
const shopRef = computed(() =>
  shop.value
    ? { _id: shopId.value, name: shop.value.name, delivery_fee: shop.value.delivery_fee, minimum_order: shop.value.minimum_order }
    : null
);
const markAdded = (id) => {
  justAdded.value = id;
  setTimeout(() => justAdded.value === id && (justAdded.value = ""), 1400);
};
const quickAdd = async (p, event) => {
  if (p.soldOut) return;
  if (p.needsChoice) {
    choosing.value = p.raw;
    return;
  }
  adding.value = p.id;
  try {
    await cartStore.addItem({
      product_id: p.id,
      quantity: 1,
      product: {
        id: p.id,
        title: p.title,
        price: p.raw.price,
        final_price: p.raw.final_price,
        image_url: p.raw.image_url,
        business_id: { _id: shopId.value, name: shop.value.name, delivery_fee: shop.value.delivery_fee, minimum_order: shop.value.minimum_order },
      },
    });
    flyToCart(event.currentTarget.closest(".product-card")?.querySelector("svg"));
    justAdded.value = p.id;
    setTimeout(() => justAdded.value === p.id && (justAdded.value = ""), 1400);
  } catch (err) {
    toast.error(err?.response?.data?.message || "Could not add to cart. Please try again.");
  } finally {
    adding.value = "";
  }
};

/** Small "fly into the cart icon" animation. */
function flyToCart(img) {
  const target = document.querySelector(".navbar-cart-icon");
  if (!img || !target) return;
  const from = img.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const ghost = img.cloneNode();
  Object.assign(ghost.style, {
    position: "fixed", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    objectFit: "contain", zIndex: 9999, pointerEvents: "none", borderRadius: "16px",
  });
  document.body.appendChild(ghost);
  ghost.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 0.9 },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(0.15)`, opacity: 0.3 },
    ],
    { duration: 700, easing: "cubic-bezier(.5,-0.2,.7,1)" }
  ).onfinish = () => ghost.remove();
}

// ---- reviews (the endpoint needs a login) ----
const { data: reviewsData, isLoading: reviewsLoading } = useQuery({
  queryKey: computed(() => ["shopReviews", shopId.value]),
  queryFn: () => reviewApi.getByBusiness(shopId.value).then((r) => r.data?.reviews?.data || []),
  enabled: computed(() => tab.value === "reviews" && isLoggedIn.value),
});
const reviews = computed(() => reviewsData.value || []);
const breakdown = computed(() =>
  [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.value.filter((r) => Math.round(r.rating) === star).length;
    return { star, count, pct: reviews.value.length ? (count / reviews.value.length) * 100 : 0 };
  })
);
const TONES = ["bg-rose-100 text-rose-700", "bg-sky-100 text-sky-700", "bg-amber-100 text-amber-700", "bg-emerald-100 text-emerald-700", "bg-violet-100 text-violet-700"];
const avatarTone = (name = "") => TONES[[...name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % TONES.length];
const dateLabel = (iso) => (iso ? new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }) : "");

const goBack = () => (window.history.length > 1 ? router.back() : router.push("/home"));
</script>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  scrollbar-width: none;
}
</style>
