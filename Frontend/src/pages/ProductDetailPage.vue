<template>
  <!-- Product detail — web version of the mobile app's ProductDetailPage
       (image, price + discount, sizes, extras, quantity, description, Add / Buy now). -->
  <ProfileShell wide>
    <!-- Loading -->
    <div v-if="isLoading" class="grid gap-6 lg:grid-cols-2">
      <div class="glass-card aspect-square animate-pulse rounded-[28px]"></div>
      <div class="space-y-4 pt-2">
        <div class="h-4 w-32 animate-pulse rounded-full bg-amber-100"></div>
        <div class="h-8 w-3/4 animate-pulse rounded-full bg-amber-100"></div>
        <div class="h-10 w-40 animate-pulse rounded-full bg-amber-100"></div>
        <div class="h-24 animate-pulse rounded-3xl bg-amber-50"></div>
      </div>
    </div>

    <!-- Not found / error -->
    <div v-else-if="isError || !product" class="flex flex-col items-center px-6 pt-10 text-center">
      <EmptyArt :icon="PackageX" />
      <p class="mt-7 text-xl font-bold text-slate-950">Product not available</p>
      <p class="mt-2 max-w-[320px] text-sm text-slate-500">It may have been removed or is out of stock right now.</p>
      <div class="mt-6 flex gap-3">
        <button type="button" class="h-11 rounded-full bg-white/80 px-6 text-sm font-semibold text-slate-700" @click="goBack">Go back</button>
        <button type="button" class="acc-grad h-11 px-6 text-sm" @click="refetch()">Try again</button>
      </div>
    </div>

    <div v-else class="grid gap-6 pb-28 lg:grid-cols-2 lg:gap-10 lg:pb-0">
      <!-- Image -->
      <div class="lg:sticky lg:top-24 lg:self-start">
        <div class="glass-card relative rounded-[28px] p-3">
          <div class="flex aspect-square items-center justify-center overflow-hidden rounded-[22px] bg-white/80">
            <img
              v-if="image && !imgFailed"
              :src="image"
              :alt="product.title"
              class="h-full w-full object-contain p-6"
              @error="imgFailed = true"
            />
            <ShoppingBasket v-else :size="64" color="#cbd5e1" />
          </div>
          <button
            type="button"
            aria-label="Go back"
            class="absolute left-6 top-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:bg-white"
            @click="goBack"
          >
            <ChevronLeft :size="22" color="#1e293b" />
          </button>
          <span v-if="discountLabel" class="absolute right-6 top-6 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm">
            {{ discountLabel }}
          </span>
        </div>
      </div>

      <!-- Info -->
      <div class="min-w-0">
        <router-link
          v-if="shop"
          :to="`/home/shop/${shop._id}`"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:underline"
        >
          <Store :size="15" />
          {{ shop.name }}
        </router-link>
        <h1 class="mt-1.5 text-2xl font-bold leading-tight text-slate-950 sm:text-3xl">{{ product.title }}</h1>

        <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span class="text-3xl font-bold text-slate-950">Rs {{ fmt(unitPrice) }}</span>
          <span v-if="oldPrice" class="text-lg text-slate-400 line-through">Rs {{ fmt(oldPrice) }}</span>
          <span v-if="discountLabel" class="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
            {{ discountLabel }}
          </span>
        </div>

        <!-- Sizes -->
        <section v-if="sizes.length" class="mt-7">
          <p class="text-base font-semibold text-slate-950">Choose size</p>
          <div class="mt-3 flex flex-wrap gap-2.5">
            <button
              v-for="s in sizes"
              :key="s.id"
              type="button"
              class="min-w-[96px] rounded-2xl border px-4 py-2.5 text-center transition disabled:cursor-not-allowed disabled:opacity-50"
              :class="s.id === sizeId ? 'border-amber-400 bg-amber-100/70 shadow-sm' : 'border-slate-200 bg-white/80 hover:border-amber-300'"
              :disabled="!s.inStock"
              @click="sizeId = s.id"
            >
              <span class="block text-sm" :class="s.id === sizeId ? 'text-slate-900' : 'text-slate-600'">{{ s.name }}</span>
              <span class="block text-sm font-bold text-slate-900">Rs {{ fmt(s.price) }}</span>
              <span v-if="!s.inStock" class="block text-xs font-semibold text-slate-500">Out of stock</span>
            </button>
          </div>
        </section>

        <!-- Extras -->
        <section v-if="extras.length" class="mt-7">
          <p class="text-base font-semibold text-slate-950">Add extra items</p>
          <div class="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              v-for="e in extras"
              :key="e.id"
              type="button"
              role="checkbox"
              :aria-checked="extraIds.includes(e.id)"
              class="flex items-center rounded-2xl border px-4 py-3 text-left transition"
              :class="extraIds.includes(e.id) ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white/70 hover:border-amber-300'"
              @click="toggleExtra(e.id)"
            >
              <span
                class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                :class="extraIds.includes(e.id) ? 'bg-amber-400' : 'bg-slate-100'"
              >
                <Check v-if="extraIds.includes(e.id)" :size="14" color="#111827" :stroke-width="3" />
                <Plus v-else :size="14" color="#94a3b8" :stroke-width="3" />
              </span>
              <span class="ml-3 min-w-0 flex-1 truncate text-sm text-slate-800">{{ e.name }}</span>
              <span class="ml-2 text-sm font-semibold text-slate-900">+ Rs {{ fmt(e.price) }}</span>
            </button>
          </div>
        </section>

        <!-- Quantity -->
        <section class="mt-7 flex items-center justify-between">
          <p class="text-base font-semibold text-slate-950">Quantity</p>
          <div class="flex items-center rounded-full bg-white/90 p-1 shadow-sm">
            <button
              type="button"
              aria-label="Decrease quantity"
              class="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
              :disabled="quantity <= 1"
              @click="quantity--"
            >
              <Minus :size="16" />
            </button>
            <span class="w-10 text-center text-base font-semibold text-slate-900">{{ quantity }}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              class="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-slate-900 transition hover:bg-amber-300"
              @click="quantity++"
            >
              <Plus :size="16" />
            </button>
          </div>
        </section>

        <!-- Description -->
        <section v-if="description" class="mt-7">
          <p class="text-base font-semibold text-slate-950">Description</p>
          <p class="mt-2 whitespace-pre-line text-[15px] leading-6 text-slate-500">{{ description }}</p>
        </section>

        <!-- Actions (desktop inline, mobile sticky bar) -->
        <div
          class="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-amber-100 bg-white/95 px-4 pb-5 pt-3 backdrop-blur
                 lg:static lg:mt-8 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
        >
          <button
            type="button"
            class="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-amber-100 text-[15px] font-semibold text-slate-800 transition hover:bg-amber-200 disabled:opacity-60"
            :disabled="adding || !orderable"
            @click="addToCart()"
          >
            <ShoppingCart :size="18" />
            <template v-if="orderable">Add · Rs {{ fmt(total) }}</template>
            <template v-else>Out of stock</template>
          </button>
          <button type="button" class="acc-grad h-12 flex-1 text-[15px]" :disabled="adding || !orderable" @click="buyNow">
            Buy now
          </button>
        </div>
      </div>
    </div>
  </ProfileShell>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuery } from "@tanstack/vue-query";
import { toast } from "vue3-toastify";
import { Check, ChevronLeft, Minus, PackageX, Plus, ShoppingBasket, ShoppingCart, Store } from "lucide-vue-next";
import EmptyArt from "@/components/EmptyArt.vue";
import ProfileShell from "@/components/profile/ProfileShell.vue";
import { productApi } from "@/api/modules/product.api";
import { listProductImage } from "@/api/modules/monthly-list.api";
import { QUERY_KEYS } from "@/api/queries/query-keys";
import { useCartStore } from "@/store/cartStore";
import { isInStock } from "@/lib/stock";

const route = useRoute();
const router = useRouter();
const cartStore = useCartStore();

const productId = computed(() => String(route.params.id));
const { data: product, isLoading, isError, refetch } = useQuery({
  queryKey: computed(() => QUERY_KEYS.PRODUCT(productId.value)),
  queryFn: () => productApi.getById(productId.value, { business_id: route.query.business_id }).then((r) => r.data.data),
  retry: false,
});

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();
const shop = computed(() => (product.value?.business_id && typeof product.value.business_id === "object" ? product.value.business_id : null));
const image = computed(() => listProductImage(product.value));
const imgFailed = ref(false);

/** Same discount rule as the backend `final_price` virtual, applied per size (matches the mobile app). */
const discounted = (price) => {
  const p = product.value;
  const d = Number(p?.discount || 0);
  if (!d) return price;
  return Math.max(0, p.discount_type === "flat" ? price - d : price - (price * d) / 100);
};

const sizes = computed(() =>
  (product.value?.sizes || []).map((s, i) => {
    const base = Number(s.price || 0);
    return {
      id: String(s._id || `${s.name}-${i}`),
      name: String(s.name || ""),
      base,
      price: discounted(base),
      inStock: isInStock(s),
    };
  })
);
const extras = computed(() =>
  (product.value?.extras || [])
    .map((e, i) => ({ id: String(e._id || `${e.name}-${i}`), name: String(e.name || "").trim(), price: Number(e.price) }))
    .filter((e) => e.name && Number.isFinite(e.price) && e.price >= 0)
);

const quantity = ref(1);
const sizeId = ref("");
const extraIds = ref([]);
watch(
  product,
  () => {
    quantity.value = 1;
    extraIds.value = [];
    sizeId.value = (sizes.value.find((s) => s.inStock) || sizes.value[0])?.id || "";
    imgFailed.value = false;
  },
  { immediate: true }
);

const size = computed(() => sizes.value.find((s) => s.id === sizeId.value));
// POS stock: the chosen size, or the product itself when it has no sizes.
const orderable = computed(() => (size.value ? size.value.inStock : isInStock(product.value)));
const unitPrice = computed(() => (size.value ? size.value.price : discounted(Number(product.value?.price || 0))));
const oldPrice = computed(() => {
  const base = size.value ? size.value.base : Number(product.value?.price || 0);
  return base > unitPrice.value ? base : 0;
});
const discountLabel = computed(() => {
  if (!oldPrice.value) return "";
  const p = product.value;
  if (p.discount_type === "flat") return `Rs ${fmt(p.discount || oldPrice.value - unitPrice.value)} OFF`;
  return `${Math.round(((oldPrice.value - unitPrice.value) / oldPrice.value) * 100)}% OFF`;
});
const chosenExtras = computed(() => extras.value.filter((e) => extraIds.value.includes(e.id)));
const total = computed(() => (unitPrice.value + chosenExtras.value.reduce((s, e) => s + e.price, 0)) * quantity.value);

/** Descriptions may contain HTML from the old rich-text editor — show plain text only (never v-html). */
const description = computed(() => {
  const raw = String(product.value?.description || "");
  if (!/[<&]/.test(raw)) return raw.trim();
  const doc = new DOMParser().parseFromString(raw.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "$&\n"), "text/html");
  return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
});

const toggleExtra = (id) => {
  extraIds.value = extraIds.value.includes(id) ? extraIds.value.filter((x) => x !== id) : [...extraIds.value, id];
};

const adding = ref(false);
const addToCart = async (silent = false) => {
  const p = product.value;
  adding.value = true;
  try {
    await cartStore.addItem({
      product_id: String(p._id || p.id),
      quantity: quantity.value,
      ...(size.value ? { variant: { id: size.value.id, name: size.value.name, price: size.value.price } } : {}),
      extras: chosenExtras.value.map(({ id, name, price }) => ({ id, name, price })),
      product: {
        id: String(p._id || p.id),
        title: p.title,
        price: p.price,
        final_price: p.final_price,
        image_url: p.image_url,
        business_id: p.business_id,
      },
    });
    if (!silent) toast.success(`${p.title} added to cart`);
    return true;
  } catch (err) {
    toast.error(err?.response?.data?.message || "Could not add to cart. Please try again.");
    return false;
  } finally {
    adding.value = false;
  }
};

const buyNow = async () => {
  if (await addToCart(true)) router.push("/home/cart");
};

const goBack = () => (window.history.length > 1 ? router.back() : router.push("/home"));
</script>
