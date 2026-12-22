<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/authStore'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import {
  LayoutGrid, Users, Store, BarChart3, ShoppingBag, Ticket,
  GraduationCap, Image, Package, ShoppingCart, Building2,
  Percent, Star, LogOut, PanelLeftClose, PanelLeftOpen, ShoppingBasket,
  Settings, Bike, AlertTriangle, Gift, MonitorSmartphone, MessagesSquare
} from 'lucide-vue-next'

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false
  }
})

// `navigate`: a menu link was clicked (the phone menu closes on it).
const emit = defineEmits(['update:collapsed', 'navigate'])

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { role, user } = storeToRefs(authStore)

const toggleCollapse = () => {
  emit('update:collapsed', !props.collapsed)
}

/** `also`: other pages that belong to the menu item. */
const isActive = ({ to, also = [] }) =>
  [to, ...also].some((path) => route.path === path || route.path.startsWith(path + '/'))

const adminMenu = [
  {
    title: 'Shops',
    items: [
      { label: 'Providers', to: '/admin/dashboard', icon: LayoutGrid },
      { label: 'Categories', to: '/admin/categories', icon: ShoppingBasket },
      { label: 'Vendors', to: '/admin/vendors', icon: Store },
      { label: 'Stats', to: '/admin/stats', icon: BarChart3 },
    ],
  },
  {
    title: 'Customers',
    items: [
      { label: 'Users', to: '/admin/users', icon: Users, also: ['/admin/total-users'] },
      { label: 'SHOP365 Store', to: '/admin/shop365/users', icon: ShoppingBag },
      { label: 'App Feedback', to: '/admin/feedback', icon: MessagesSquare },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { label: 'Vouchers', to: '/admin/vouchers', icon: Ticket },
      { label: 'Invite Rewards', to: '/admin/referrals', icon: Gift },
      { label: 'Carousel', to: '/admin/carousel', icon: Image },
    ],
  },
  {
    title: 'Riders & interns',
    items: [
      { label: 'Rider Applications', to: '/admin/rider-applications', icon: Bike },
      { label: 'Rider Cancellations', to: '/admin/rider-cancellations', icon: AlertTriangle },
      { label: 'Intern Applications', to: '/admin/internship-applications', icon: GraduationCap },
    ],
  },
]

const restaurantAdminMenu = [
  {
    title: 'Sales',
    items: [
      { label: 'Orders', to: '/admin/orders', icon: ShoppingCart },
      { label: 'Riders', to: '/admin/riders', icon: Bike },
      { label: 'Reviews', to: '/admin/business-reviews', icon: Star },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { label: 'Products', to: '/admin/menu', icon: Package },
      { label: 'Discount', to: '/admin/discount', icon: Percent },
    ],
  },
  {
    title: 'My shop',
    items: [
      { label: 'Business Settings', to: '/admin/provider-settings', icon: Settings },
      { label: 'POS Connection', to: '/admin/pos-connection', icon: MonitorSmartphone },
      { label: 'Sub Businesses', to: '/admin/sub-business', icon: Building2 },
    ],
  },
]

const menu = computed(() => {
  if (role.value === 'admin') return adminMenu
  if (role.value === 'restaurant_admin') return restaurantAdminMenu
  return []
})

const roleLabel = computed(() => (role.value === 'admin' ? 'Administrator' : 'Restaurant Admin'))
const initials = computed(() =>
  (user.value?.name || roleLabel.value).trim().split(/\s+/).slice(0, 2).map((part) => part[0].toUpperCase()).join('')
)

const handleLogout = () => {
  authStore.logout()
  router.push('/userLogin')
}

// The scrollbar is hidden; a faded edge shows that there is more of the menu above or below.
const nav = ref(null)
const moreAbove = ref(false)
const moreBelow = ref(false)
const updateFades = () => {
  const el = nav.value
  if (!el) return
  moreAbove.value = el.scrollTop > 1
  moreBelow.value = el.scrollTop + el.clientHeight < el.scrollHeight - 1
}

let resizeObserver = null
onMounted(async () => {
  await nextTick()
  // On a short screen the open page's link may start below the fold.
  nav.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  resizeObserver = new ResizeObserver(updateFades)
  resizeObserver.observe(nav.value)
})
onUnmounted(() => resizeObserver?.disconnect())
</script>

<template>
  <aside
    :class="[
      'fixed inset-y-0 left-0 z-40 flex flex-col bg-background border-r border-border transition-[width] duration-300 ease-in-out',
      collapsed ? 'w-16' : 'w-64'
    ]"
  >
    <div class="flex h-16 shrink-0 items-center gap-3 border-b border-border px-3.5">
      <img src="/Appicon.png" alt="" class="h-9 w-9 shrink-0 rounded-lg" />
      <div v-if="!collapsed" class="min-w-0 whitespace-nowrap leading-tight">
        <p class="text-base font-bold tracking-tight">Shop365</p>
        <p class="text-xs text-muted-foreground">{{ roleLabel }}</p>
      </div>
    </div>

    <nav ref="nav" aria-label="Main menu" :class="{ 'more-above': moreAbove, 'more-below': moreBelow }" class="sidebar-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-2" @scroll.passive="updateFades">
      <div v-for="(group, index) in menu" :key="group.title" :class="index > 0 && (collapsed ? 'mt-2 border-t border-border pt-2' : 'mt-3')">
        <p v-if="!collapsed" class="whitespace-nowrap px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          {{ group.title }}
        </p>
        <div class="space-y-0.5">
          <Tooltip v-for="item in group.items" :key="item.to" :disabled="!collapsed" :delay-duration="100">
            <TooltipTrigger as-child>
              <router-link
                :to="item.to"
                :aria-label="item.label"
                :aria-current="isActive(item) ? 'page' : undefined"
                :class="[
                  'flex h-9 items-center gap-3 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  collapsed ? 'justify-center' : 'px-3',
                  isActive(item)
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                ]"
                @click="emit('navigate')"
              >
                <component :is="item.icon" class="h-[18px] w-[18px] shrink-0" />
                <span v-if="!collapsed" class="truncate">{{ item.label }}</span>
              </router-link>
            </TooltipTrigger>
            <TooltipContent v-if="collapsed" side="right" :side-offset="10">{{ item.label }}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </nav>

    <div :class="['flex shrink-0 gap-1 border-t border-border p-2.5', collapsed ? 'flex-col items-center' : 'items-center']">
      <router-link
        to="/admin/profile"
        title="My profile"
        class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        @click="emit('navigate')"
      >
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
          {{ initials }}
        </span>
        <span v-if="!collapsed" class="truncate text-sm font-medium">{{ user?.name || roleLabel }}</span>
      </router-link>
      <button
        type="button"
        title="Logout"
        aria-label="Logout"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        @click="handleLogout"
      >
        <LogOut class="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        :title="collapsed ? 'Expand menu' : 'Collapse menu'"
        :aria-label="collapsed ? 'Expand menu' : 'Collapse menu'"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        @click="toggleCollapse"
      >
        <component :is="collapsed ? PanelLeftOpen : PanelLeftClose" class="h-[18px] w-[18px]" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
.sidebar-scroll {
  --fade-top: 0px;
  --fade-bottom: 0px;
  scrollbar-width: none;
  mask-image: linear-gradient(to bottom, transparent, #000 var(--fade-top), #000 calc(100% - var(--fade-bottom)), transparent);
}
.sidebar-scroll::-webkit-scrollbar {
  display: none;
}
.more-above {
  --fade-top: 28px;
}
.more-below {
  --fade-bottom: 28px;
}
</style>
