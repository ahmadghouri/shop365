import {
  createRouter,
  createWebHistory,
  createWebHashHistory,
} from "vue-router";

import { useCartStore } from "../store/cartStore";

// User Pages
import Splash from "../pages/Splash.vue";
import RegisterPage from "../pages/RegisterPage.vue";
import RegisterComplete from "../pages/RegisterComplete.vue";
import Categories from "../pages/Categories.vue";
import Cart from "../pages/Cart.vue";
import ProductDetailsPage from "../pages/ProductDetailPage.vue";
import UserLayout from "../layout/UserLayout.vue";

// Admin Pages
import AdminLayout from "../layout/AdminLayout.vue";
import Login from "../pages/Admin/Login.vue";
import Dashboard from "../pages/Admin/Dashboard.vue";
import AdminCategories from "../pages/Admin/Categories.vue";
import Product from "../pages/Admin/Products.vue";
import UserAdmin from "../pages/Admin/User.vue";
import CarouselImages from "../pages/Admin/CarouselImages.vue";
import RestaurantAdminDashboard from "../pages/RestaurantAdmin/RestaurantAdminDashboard.vue";
import ProviderSettings from "../pages/RestaurantAdmin/ProviderSettings.vue";
import PosConnection from "../pages/RestaurantAdmin/PosConnection.vue";
import OurStoreUsers from "../pages/Admin/OurStoreUsers.vue";
import RestaurantOrder from "../pages/RestaurantAdmin/RestaurantOrder.vue";
import BusinessReviews from "../pages/RestaurantAdmin/BusinessReviews.vue";
import Profile from "../pages/Profile.vue";
import OrderHistory from "../pages/OrderHistory.vue";
import UserLogin from "../pages/Login.vue";
import ForgotPassword from "../pages/ForgotPassword.vue";
import SearchProduct from "../pages/SearchProduct.vue";
import Discount from "../pages/RestaurantAdmin/Discount.vue";
import ViewAdmins from "../components/ViewAdmins.vue";
import ShopStats from "../pages/Admin/ShopStats.vue";
import TotalUsers from "../pages/Admin/TotalUsers.vue";
import { useAuthStore } from "../stores/authStore";
import { storeToRefs } from "pinia";
import Voucher from "../pages/Admin/Voucher.vue";
import ViewVoucher from "../pages/Admin/ViewVoucher.vue";
import SubBusiness from "../pages/RestaurantAdmin/SubBusiness.vue";
import SubProducts from "../pages/RestaurantAdmin/SubProducts.vue";
import InternshipApplications from "../pages/Admin/InternshipApplications.vue";
import RiderApplications from "../pages/Admin/RiderApplications.vue";
import RiderApplicationDetail from "../pages/Admin/RiderApplicationDetail.vue";
import RiderCancellations from "../pages/Admin/RiderCancellations.vue";
import Riders from "../pages/RestaurantAdmin/Riders.vue";

const routes = [
  {
    path: "/",
    name: "TownService",
    component: Splash,
    beforeEnter: (to, from, next) => {
      const authStore = useAuthStore();
      const { isAuthenticated } = storeToRefs(authStore);

      if (isAuthenticated.value) {
        next({ name: "Categories" });
      } else {
        next();
      }
    },
  },
  {
    path: "/register",
    name: "Register",
    component: RegisterPage,
    beforeEnter: (to, from, next) => {
      const authStore = useAuthStore();
      const { isAuthenticated } = storeToRefs(authStore);

      if (isAuthenticated.value) {
        next({ name: "Categories" });
      } else {
        next();
      }
    },
  },
  {
    path: "/login",
    name: "UserLogin",
    component: UserLogin,
  },
  {
    path: "/forgot-password",
    name: "ForgotPassword",
    component: ForgotPassword,
  },
  {
    // Link shared from the app's "Invite Friends" page
    path: "/invite/:code",
    name: "Invite",
    component: () => import("../pages/InvitePage.vue"),
  },
  {
    path: "/register/complete",
    name: "compRegister",
    component: RegisterComplete,
  },

  // User Routes
  {
    path: "/home",
    component: UserLayout,
    meta: {
      requiresAuth: true,
    },
    children: [
      {
        path: "",
        name: "Categories",
        component: Categories,
      },
      {
        path: "search",
        name: "Search",
        component: SearchProduct,
      },
      {
        path: "shop/:id",
        name: "CategoryPage",
        component: () => import("../pages/ShopPage.vue"),
      },
      {
        path: "product/:id",
        name: "ProductDetailsPage",
        component: ProductDetailsPage,
        props: (route) => ({
          id: route.params.id,
          businessId: route.query.business_id,
        }),
        meta: {
          allowGuest: true, // Add this meta field
        },
      },
      {
        path: "cart",
        name: "Cart",
        component: Cart,
        meta: {
          allowGuest: true, // Add this meta field
        },
      },
      {
        path: "lists",
        name: "Lists",
        component: () => import("../pages/lists/MyLists.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "lists/:id",
        name: "ListDetail",
        component: () => import("../pages/lists/ListDetail.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile",
        name: "UserProfile",
        component: () => import("../pages/profile/ProfileHub.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/edit",
        name: "ProfileEdit",
        component: () => import("../pages/profile/EditProfile.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/password",
        name: "ProfilePassword",
        component: () => import("../pages/profile/ChangePassword.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/addresses",
        name: "ProfileAddresses",
        component: () => import("../pages/profile/Addresses.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/security",
        name: "ProfileSecurity",
        component: () => import("../pages/profile/Security.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/reviews",
        name: "ProfileReviews",
        component: () => import("../pages/profile/MyReviews.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "profile/notifications",
        name: "ProfileNotifications",
        component: () => import("../pages/profile/Notifications.vue"),
        meta: { requiresAuth: true },
      },
      {
        path: "orders",
        name: "ViewOrders",
        component: OrderHistory,
        meta: {
          requiresAuth: true,
        },
      },
    ],
  },

  // Admin Routes
  {
    path: "/admin/login",
    name: "AdminLogin",
    component: Login,
  },
  {
    path: "/admin",
    component: AdminLayout,
    meta: {
      requiresAdminAuth: true,
    },
    children: [
      {
        path: "dashboard",
        name: "Dashboard",
        component: Dashboard,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "categories",
        name: "AdminCategories",
        component: AdminCategories,
        meta: {
          requiresAdminAuth: true,
          adminOnly: true,
        },
      },
      {
        path: "products/:id",
        name: "Products",
        component: Product,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "internship-applications",
        name: "Internship Applications",
        component: InternshipApplications,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "rider-applications",
        name: "Rider Applications",
        component: RiderApplications,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "rider-cancellations",
        name: "Rider Cancellations",
        component: RiderCancellations,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "rider-applications/:id",
        name: "Rider Application Detail",
        component: RiderApplicationDetail,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "carousel",
        name: "AdminCarousel",
        component: CarouselImages,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "sub-business",
        name: "Sub-Business",
        component: SubBusiness,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "create-voucher",
        name: "Voucher",
        component: Voucher,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "vouchers",
        name: "Vouchers",
        component: ViewVoucher,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "feedback",
        name: "AppFeedback",
        component: () => import("../pages/Admin/AppFeedback.vue"),
        meta: {
          title: "App Feedback",
          requiresAdminAuth: true,
          adminOnly: true,
        },
      },
      {
        path: "referrals",
        name: "Referrals",
        component: () => import("../pages/Admin/Referrals.vue"),
        meta: {
          requiresAdminAuth: true,
          adminOnly: true,
        },
      },
      {
        path: "users",
        name: "Users",
        component: UserAdmin,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "total-users",
        name: "TotalUsers",
        component: TotalUsers,
        meta: {
          title: "All Users",
          requiresAdminAuth: true,
        },
      },
      {
        path: "shop365/users",
        name: "OuStoreUsers",
        component: OurStoreUsers,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "vendors",
        name: "Vendors",
        component: ViewAdmins,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "stats",
        name: "Stats",
        component: ShopStats,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "orders",
        name: "RestaurantOrders",
        component: RestaurantOrder,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "menu",
        name: "RestaurantAdminDashboard",
        component: RestaurantAdminDashboard,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "provider-settings",
        name: "ProviderSettings",
        component: ProviderSettings,
        meta: {
          title: "Business Settings",
          requiresAdminAuth: true,
        },
      },
      {
        path: "pos-connection",
        name: "PosConnection",
        component: PosConnection,
        meta: {
          title: "POS Connection",
          requiresAdminAuth: true,
        },
      },
      {
        path: "riders",
        name: "Riders",
        component: Riders,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "business-reviews",
        name: "Business-Reviews",
        component: BusinessReviews,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "businesses/:id/:name",
        name: "restaurant-products",
        component: SubProducts,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "discount",
        name: "Discount",
        component: Discount,
        meta: {
          requiresAdminAuth: true,
        },
      },
      {
        path: "profile",
        name: "AdminProfile",
        component: Profile,
        meta: {
          requiresAuth: true,
          title: "My Profile",
        },
      },
    ],
  },

  // ---- Old URLs → new ones (keep bookmarks and old links working) ----
  { path: "/userlogin", redirect: (to) => ({ path: "/login", query: to.query }) },
  { path: "/forgotpassword", redirect: (to) => ({ path: "/forgot-password", query: to.query }) },
  { path: "/compregister", redirect: (to) => ({ path: "/register/complete", query: to.query }) },
  { path: "/home/categories", redirect: (to) => ({ path: "/home", query: to.query }) },
  { path: "/home/category/:id", redirect: (to) => ({ path: `/home/shop/${to.params.id}`, query: to.query }) },
  { path: "/home/order", redirect: "/home/cart" },
  { path: "/home/checkout", redirect: "/home/cart" },
  { path: "/home/order-confirmation", redirect: "/home/orders" },
  { path: "/home/contact", redirect: "/home" },
  { path: "/home/orderconfirmation", redirect: (to) => ({ path: "/home/order-confirmation", query: to.query }) },
  { path: "/home/vieworders", redirect: (to) => ({ path: "/home/orders", query: to.query }) },
  { path: "/admin", redirect: "/admin/login" },
  { path: "/admin/restaurantOrders", redirect: "/admin/orders" },
  { path: "/admin/restaurantAdminDashboard", redirect: "/admin/menu" },
  {
    path: "/business/:id/:name",
    redirect: (to) => `/admin/businesses/${to.params.id}/${encodeURIComponent(to.params.name)}`,
  },
];

const router = createRouter({
  history: !!import.meta.env.VITE_CORDOVA_ENV
    ? createWebHashHistory()
    : createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore();
  const { isAuthenticated, role } = storeToRefs(authStore);
  const cartStore = useCartStore();

  if (to.meta.adminOnly) {
    if (!isAuthenticated.value) return next({ name: "AdminLogin" });
    if (role.value !== "admin") return next({ name: "RestaurantOrders" });
  }

  // Browsing pages guests can open (the home hero search lands on "Search")
  const publicRoutes = ["Categories", "CategoryPage", "ProductDetailsPage", "Search"];
  if (publicRoutes.includes(to.name)) {
    return next();
  }

  if (to.name === "Cart") {
    // Allow access if authenticated or has items in guest cart
    if (isAuthenticated.value || cartStore.cartItems.length > 0) {
      return next();
    }
  }

  if (to.meta.requiresAuth) {
    if (isAuthenticated.value) {
      if (role.value === "admin") {
        next();
      } else if (role.value === "restaurant_admin") {
        if (to.meta.requiresAdminAuth) {
          next();
        } else {
          if (
            to.name !== "RestaurantOrders" &&
            to.name !== "RestaurantAdminDashboard"
          ) {
            next({ name: "RestaurantOrders" });
          } else {
            next();
          }
        }
      } else {
        next();
      }
    } else {
      next({ name: "UserLogin" });
    }
  } else if (to.meta.requiresAdminAuth) {
    if (isAuthenticated.value) {
      if (role.value === "admin") {
        next(); // Allow admin access
      } else if (role.value === "restaurant_admin") {
        next(); // Allow restaurant_admin to access any route that requires admin auth
      } else {
        next({ name: "AdminLogin" }); // Redirect to AdminLogin if the role doesn't match
      }
    } else {
      next({ name: "AdminLogin" }); // Redirect to AdminLogin if no token
    }
  } else {
    // Check if the user is already logged in when accessing login/register pages
    console.log("loading route:", to.name);
    if (
      isAuthenticated.value &&
      (to.name === "UserLogin" || to.name === "Register")
    ) {
      next({ name: "Categories" }); // Redirect to Categories if already logged in
    }
    if (isAuthenticated.value && to.name === "AdminLogin") {
      if (role.value === "restaurant_admin") {
        next("/admin/restaurantOrders"); // Allow restaurant_admin to access any route that requires admin auth
      } else if (role.value === "admin") {
        next({ name: "Dashboard" }); // Redirect to Categories if already logged in
      } else {
        next({ name: "Categories" }); // Redirect to Categories if already logged in
      }
    } else {
      next(); // Allow access to public routes
    }
  }
});

export default router;
