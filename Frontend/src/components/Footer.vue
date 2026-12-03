<template>
  <footer class="relative mt-16 overflow-hidden rounded-t-[36px] bg-[#1D1D1D] text-white">
    <!-- soft glow, same as the dark banners -->
    <div class="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl"></div>
    <div class="pointer-events-none absolute -bottom-40 -left-20 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl"></div>

    <div class="relative mx-auto max-w-6xl px-8 pb-8 pt-14">
      <div class="grid grid-cols-[1.4fr_1fr_1fr] gap-12">
        <!-- Brand -->
        <div>
          <router-link to="/home" class="text-3xl font-bold tracking-tight">
            <span class="text-amber-400">Shop</span><span class="text-white">365</span>
          </router-link>
          <p class="mt-4 max-w-xs text-[15px] leading-6 text-slate-400">
            Groceries, food and everyday essentials from shops near you, delivered to your door.
          </p>
          <router-link
            to="/home/lists"
            class="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-amber-400 px-5 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
          >
            <ListChecks :size="17" />
            Build your grocery list
          </router-link>
        </div>

        <!-- Explore -->
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Explore</p>
          <nav class="mt-5 flex flex-col gap-3">
            <router-link
              v-for="link in links"
              :key="link.to"
              :to="link.to"
              class="group inline-flex w-fit items-center gap-2 text-[15px] text-slate-300 transition hover:text-amber-400"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-slate-600 transition group-hover:bg-amber-400"></span>
              {{ link.text }}
            </router-link>
          </nav>
        </div>

        <!-- Contact -->
        <div>
          <p class="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Get in touch</p>
          <div class="mt-5 flex flex-col gap-3">
            <a
              v-for="email in emails"
              :key="email"
              :href="`mailto:${email}`"
              class="group inline-flex w-fit items-center gap-3 text-[15px] text-slate-300 transition hover:text-amber-400"
            >
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10 transition group-hover:bg-amber-400/15 group-hover:ring-amber-400/40">
                <Mail :size="16" />
              </span>
              {{ email }}
            </a>
          </div>
        </div>
      </div>

      <div class="mt-12 flex items-center justify-between border-t border-white/10 pt-6 text-sm text-slate-500">
        <p>&copy; {{ year }} Shop365. All rights reserved.</p>
        <p>Empowering your needs, every day of the year.</p>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { ListChecks, Mail } from "lucide-vue-next";

const links = [
  { to: "/home", text: "Home" },
  { to: "/home/orders", text: "My orders" },
  { to: "/home/lists", text: "My lists" },
  { to: "/home/cart", text: "Cart" },
  { to: "/home/profile", text: "Profile" },
];

const emails = ["shop365@example.com", "nbthub@gmail.com"];
const year = new Date().getFullYear();
</script>
