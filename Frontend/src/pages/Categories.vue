<template>
  <!-- Customer home — a web copy of the mobile app's home screen
       (AppBackground gradient, glass cards, yellow promo, notch cards). -->
  <div class="app-bg min-h-screen">
    <div class="mx-auto w-full max-w-6xl pb-16">
      <!-- ===== Hero: desktop only (phones keep the yellow banner below) ===== -->
      <section class="hidden px-4 pt-6 lg:block">
        <div class="hero relative overflow-hidden rounded-[28px] px-10 py-8">
          <!-- right side: today's best discount as a coupon (biggest shop deal, else biggest product deal) -->
          <div class="pointer-events-none absolute -right-16 top-1/2 h-[150%] w-[45%] -translate-y-1/2 rounded-full bg-white/40 blur-3xl"></div>
          <div v-if="heroDeal" class="absolute inset-y-0 right-10 flex items-center">
            <button
              type="button"
              class="coupon-wrap group block text-left transition hover:-translate-y-0.5"
              @click="heroDeal.open()"
            >
              <div class="coupon flex h-[136px] w-[360px] items-stretch overflow-hidden rounded-[22px] bg-white xl:w-[390px]">
                <!-- amount -->
                <div class="flex w-[116px] shrink-0 flex-col items-center justify-center bg-gradient-to-b from-[#1f2937] to-[#111827]">
                  <span class="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">{{ heroDeal.prefix }}</span>
                  <span class="mt-1 flex items-baseline font-bold leading-none text-[#FCD34D]">
                    <span v-if="heroDeal.cur" class="mr-0.5 text-sm">{{ heroDeal.cur }}</span>
                    <span :class="heroDeal.num.length > 3 ? 'text-[26px]' : 'text-[36px]'">{{ heroDeal.num }}</span>
                    <span v-if="heroDeal.unit" class="text-xl">{{ heroDeal.unit }}</span>
                  </span>
                  <span class="mt-1 text-xs font-semibold tracking-[0.2em] text-white">OFF</span>
                </div>
                <!-- tear line -->
                <div class="my-4 border-l-2 border-dashed border-slate-200"></div>
                <!-- details -->
                <div class="flex min-w-0 flex-1 items-center gap-3 py-4 pl-4 pr-4">
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-[15px] font-semibold capitalize text-[#111827]">{{ heroDeal.title }}</p>
                    <p v-if="heroDeal.price" class="mt-1 flex items-baseline gap-1.5">
                      <span class="text-sm font-semibold text-[#111827]">Rs {{ heroDeal.price.toLocaleString() }}</span>
                      <span v-if="heroDeal.oldPrice" class="truncate text-[11px] text-slate-400 line-through">Rs {{ heroDeal.oldPrice.toLocaleString() }}</span>
                    </p>
                    <p v-else class="mt-1 truncate text-xs text-slate-500">{{ heroDeal.text }}</p>
                    <span class="mt-3 inline-flex h-8 items-center gap-1 rounded-full bg-[#FCD34D] px-3.5 text-xs font-semibold text-[#111827] transition group-hover:bg-[#fbbf24]">
                      {{ heroDeal.cta }}
                      <svg class="h-3.5 w-3.5 transition group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                      </svg>
                    </span>
                  </div>
                  <img
                    v-if="heroDeal.image && !hiddenPics.has(heroDeal.image)"
                    :src="heroDeal.image"
                    alt=""
                    class="h-[84px] w-[84px] shrink-0 rounded-2xl bg-amber-50 object-cover ring-1 ring-slate-100"
                    @error="hiddenPics.add(heroDeal.image)"
                  />
                </div>
              </div>
            </button>
          </div>

          <div class="relative max-w-[58%]">
<h1 class="text-[26px] font-semibold leading-tight text-[#111827]">What would you like today?</h1>
            <p class="mt-1 text-sm text-[#111827]/65">
              Groceries, food and more from shops near you<template v-if="openShopsCount"> · {{ openShopsCount }} {{ openShopsCount === 1 ? 'shop' : 'shops' }} open now</template>
            </p>

            <form class="mt-5 flex items-center rounded-full bg-white p-1.5 pl-5 shadow-[0_10px_30px_-12px_rgba(120,80,0,0.45)]" @submit.prevent="goSearch">
              <svg class="h-5 w-5 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="7" /><path stroke-linecap="round" d="m20 20-3.5-3.5" />
              </svg>
              <input
                v-model.trim="heroSearch"
                type="search"
                placeholder="Search for biryani, milk, burgers…"
                class="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button type="submit" class="h-11 shrink-0 rounded-full bg-[#111827] px-7 text-sm font-semibold text-white transition hover:bg-black">
                Search
              </button>
            </form>

            <div v-if="categories.length" class="mt-4 flex flex-wrap items-center gap-2">
              <span class="mr-1 text-xs text-[#111827]/60">Popular:</span>
              <button
                v-for="cat in categories.slice(0, 5)"
                :key="cat.id"
                type="button"
                class="flex items-center gap-1.5 rounded-full border border-white/70 bg-white/55 py-1 pl-1 pr-3 text-xs font-medium text-[#111827] transition hover:bg-white"
                @click="selectCategory(cat); scrollToShops()"
              >
                <img v-if="cat.imageUri" :src="cat.imageUri" alt="" class="h-6 w-6 rounded-full bg-white object-contain p-0.5" />
                {{ cat.name }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ===== Categories (mobile CategoryList) ===== -->
      <div class="no-scrollbar mt-4 overflow-x-auto">
        <div class="flex gap-3 px-4 py-1">
          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="glass-light flex min-h-[92px] w-32 shrink-0 flex-col rounded-xl pl-3 pt-3 text-left transition"
            :class="selectedCategoryId === cat.id ? 'bg-white/70 ring-2 ring-inset ring-[#EAB308]' : 'hover:bg-white/60'"
            @click="selectCategory(cat)"
          >
            <span class="truncate pr-2 text-sm text-slate-900">{{ cat.name }}</span>
            <span class="mt-0.5 truncate pr-2 text-[11px] font-light text-[#6B7280]">{{ cat.subtitle }}</span>
            <span class="flex flex-1 items-end justify-end pb-1 pr-1">
              <img v-if="cat.imageUri" :src="cat.imageUri" alt="" class="h-12 w-12 object-contain" />
            </span>
          </button>
        </div>
      </div>

      <!-- Banner: phones / tablets only (hidden on desktop) -->
      <div class="mt-4 px-4 lg:hidden">
        <!-- Admin carousel images, if any -->
        <div v-if="bannerImages.length" class="relative h-[160px] overflow-hidden rounded-[24px] bg-slate-100 sm:h-[170px] lg:h-[160px]">
          <img
            v-for="(img, i) in bannerImages"
            :key="img.id"
            v-show="i === bannerIndex"
            :src="img.src"
            :alt="img.title || ''"
            class="absolute inset-0 h-full w-full object-cover"
          />
          <div v-if="bannerImages.length > 1" class="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5">
            <button
              v-for="(img, i) in bannerImages"
              :key="img.id"
              type="button"
              class="h-1.5 rounded-full transition-all"
              :class="i === bannerIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/60'"
              @click="bannerIndex = i"
            />
          </div>
        </div>

        <!-- Ad-style yellow banner with big product pictures on the right -->
        <div v-else class="promo relative h-[160px] overflow-hidden rounded-[24px] sm:h-[170px] lg:h-[160px]">
          <!-- soft light behind the pictures -->
          <div class="pointer-events-none absolute -right-10 top-1/2 h-[140%] w-[55%] -translate-y-1/2 rounded-full bg-white/40 blur-3xl"></div>
          <!-- contour lines -->
          <svg class="pointer-events-none absolute top-0 hidden h-full opacity-15 md:block" style="left: 40%; width: 26%" viewBox="0 0 160 220" preserveAspectRatio="none">
            <path v-for="o in [0, 13, 26, 39]" :key="o" :d="`M ${92 + o} -20 C ${28 + o} 54, ${24 + o} 150, ${74 + o} 242`" fill="none" stroke="#E3A900" stroke-width="1.3" />
          </svg>

          <!-- pictures: a tidy row on the right (each on a soft shadow) -->
          <div class="absolute inset-y-0 right-0 hidden w-[52%] items-center justify-end gap-6 pr-8 md:flex lg:gap-10 lg:pr-12">
            <div v-for="img in promoImages" :key="img" class="flex flex-col items-center">
              <img :src="img" alt="" class="promo-pic h-20 w-20 lg:h-24 lg:w-24" />
              <span class="mt-1 h-2.5 w-16 rounded-[50%] bg-[#B98500]/25 blur-[2px] lg:w-20"></span>
            </div>
          </div>
          <img
            v-if="promoImages[0]"
            :src="promoImages[0]"
            alt=""
            class="promo-pic absolute bottom-4 right-4 h-20 w-20 md:hidden"
          />

          <!-- copy -->
          <div class="relative z-10 flex h-full max-w-[70%] flex-col justify-center px-5 sm:px-8 md:max-w-[46%]">
            <span
              v-if="featuredStore"
              class="mb-2 self-start rounded-full bg-[#111827] px-3 py-1 text-xs font-bold text-[#FCD34D]"
            >
              {{ featuredStore.discount }}% OFF
            </span>
            <template v-if="featuredStore">
              <p class="text-[20px] font-extrabold leading-[1.1] text-[#111827] sm:text-[24px]">Stock up &amp;<br />Save Big</p>
              <p class="mt-1.5 truncate text-xs text-[#111827]/80 sm:text-sm">On {{ featuredStore.name }}</p>
            </template>
            <template v-else>
              <p class="text-[20px] font-extrabold leading-[1.1] text-[#111827] sm:text-[24px]">Shops near you,<br />delivered fast</p>
              <p class="mt-1.5 truncate text-xs text-[#111827]/80 sm:text-sm">
                Groceries, food and more<template v-if="openShopsCount"> · {{ openShopsCount }} open now</template>
              </p>
            </template>
            <button
              type="button"
              class="mt-2.5 h-9 self-start rounded-full bg-[#111827] px-5 text-xs font-bold text-white transition hover:bg-black sm:text-sm"
              @click="featuredStore ? handleBusinessClick(featuredStore) : scrollToShops()"
            >
              {{ featuredStore ? 'Order now' : 'Browse shops' }}
            </button>
          </div>
        </div>
      </div>

      <!-- ===== Shops ===== -->
      <section ref="shopsSection" class="mt-6 scroll-mt-24 px-5">
        <h2 class="mb-3 text-lg font-medium text-[#111827]">
          {{ selectedCategory ? selectedCategory.name : 'All' }} shops
        </h2>

        <div v-if="isLoading" class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <div v-for="i in 8" :key="i" class="glass-light rounded-xl p-1.5">
            <div class="aspect-[175/129] animate-pulse rounded-lg bg-slate-200/60"></div>
            <div class="space-y-2 px-2 pb-2 pt-3">
              <div class="h-4 w-3/4 animate-pulse rounded bg-slate-200/60"></div>
              <div class="h-3 w-1/2 animate-pulse rounded bg-slate-200/60"></div>
            </div>
          </div>
        </div>

        <div v-else-if="filteredRestaurants.length" class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <div
            v-for="store in filteredRestaurants"
            :key="store.id"
            class="glass-light cursor-pointer rounded-xl transition hover:bg-white/60"
            @click="handleBusinessClick(store)"
          >
            <div class="relative aspect-[175/129] p-1.5" :class="{ 'opacity-60 grayscale': !isOpen(store.opening_time, store.closing_time, store.is_closed) }">
              <ShapeImage :src="shopImage(store)" :label="store.name" cover />
              <span v-if="store.discount > 0" class="absolute left-2.5 top-2.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                {{ store.discount }}% OFF
              </span>
              <span class="notch-btn">
                <svg class="h-4 w-4 text-[#111827]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </span>
            </div>
            <div class="px-2 pb-2 pt-2">
              <p class="truncate text-sm font-medium text-[#111827]">{{ store.name }}</p>
              <p class="mt-0.5 truncate text-[11px] font-light text-slate-400">
                <span :class="isOpen(store.opening_time, store.closing_time, store.is_closed) ? 'text-emerald-600' : 'text-slate-500'">
                  {{ isOpen(store.opening_time, store.closing_time, store.is_closed) ? 'Open' : store.is_closed ? 'Closed for now' : `Closed · opens ${formatTime(store.opening_time)}` }}
                </span>
                <template v-if="store.delivery_time"> · {{ deliveryTimeLabel(store.delivery_time) }}</template>
              </p>
              <div class="mt-1.5 flex items-center justify-between gap-2">
                <span class="truncate text-[11px] text-slate-500">
                  {{ Number(store.delivery_fee) > 0 ? `Rs ${Number(store.delivery_fee).toLocaleString()} delivery` : 'Free delivery' }}
                </span>
                <span class="shrink-0 text-sm font-semibold text-slate-800">
                  <template v-if="store.reviews_count">★ {{ Number(store.reviews_avg_rating || 0).toFixed(1) }}</template>
                  <template v-else><span class="text-xs font-medium text-slate-400">New</span></template>
                </span>
              </div>
            </div>
          </div>
        </div>

        <p v-else class="glass-light rounded-xl px-6 py-10 text-center text-slate-500">
          No shops in this category yet.
        </p>
      </section>

      <!-- ===== Top Selling products (mobile TopSellingProducts) ===== -->
      <section v-if="products.length" class="mt-6 px-5">
        <h2 class="mb-3 text-lg font-medium text-[#111827]">Top Selling products</h2>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <ProductCard
            v-for="p in products"
            :key="p.id"
            :name="p.name"
            :store="p.store"
            :image="p.imageUri"
            :price="p.price"
            :original-price="p.originalPrice || 0"
            :discount="p.discount || 0"
            :discount-type="p.discountType"
            :sold-out="p.soldOut"
            :closed="p.closed"
            @open="openProduct(p)"
          />
        </div>
      </section>
    </div>

    <StoreClosedPopUp
      :show="showStoreClosedPopup"
      @confirm="handleStoreClosedConfirm"
      @cancel="handleStoreClosedCancel"
    />
  </div>

  <!-- Internship Form Modal -->
  <Teleport to="body">
    <div
      v-show="showformmodal"
      class="fixed inset-0 bg-black bg-opacity-50 z-[60] flex items-center justify-center p-4"
      @click=""
    >
      <div class="bg-white internship-modal w-full max-w-md rounded-[20px] shadow-xl p-6" @click.stop>
        <!-- Modal Header -->
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-2xl font-bold text-gray-800">📢 Internship Opportunity</h2>
          <button
            @click="closeformmodal"
            class="text-gray-600 hover:text-gray-800"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
  
        <!-- View Details Button -->
        <div class="mb-4">
          <button
            @click="showinfoModal"
            class="text-yellow-500 hover:text-yellow-700 font-semibold"
          >
            View details
          </button>
        </div>
  
        <!-- Internship Form -->
        <form @submit.prevent="submitInternshipApplication">
          <!-- Full Name -->
          <div class="mb-4">
            <label class="block text-gray-600 font-semibold mb-2">Full Name</label>
            <input
              v-model="formData.full_name"
              type="text"
              class="w-full border rounded p-2"
              placeholder="Enter your full name"
              required
            />
          </div>
  
          <!-- Email -->
          <div class="mb-4">
            <label class="block text-gray-600 font-semibold mb-2">Email Address</label>
            <input
              v-model="formData.email"
              type="email"
              class="w-full border rounded p-2"
              placeholder="Enter your email"
              required
            />
          </div>
          
          <!-- Phone Number -->
          <div class="mb-4">
            <label class="block text-gray-600 font-semibold mb-2">Phone Number</label>
            <input
              v-model="formData.phone"
              type="tel"
              class="w-full border rounded p-2"
              placeholder="Enter your phone number"
              required
            />
          </div>
  
          <!-- Portfolio Website / GitHub (optional, URL) -->
          <div class="mb-4">
            <label class="block text-gray-600 font-semibold mb-2">Portfolio Website / GitHub</label>
            <input
              v-model="formData.portfolio_url"
              type="url"
              class="w-full border rounded p-2"
              placeholder="Enter your portfolio or GitHub URL (optional)"
            />
          </div>
  
          <!-- Academic Information(optional) -->
           <div class="mb-4">
            <label class="block text-gray-600 font-semibold mb-2">Academic Information</label>
            <input
              v-model="formData.academic_info"
              type="text"
              class="w-full border rounded p-2"
              placeholder="Enter your Academic Information (optional)"
            />
          </div>
  
          <!-- Important Note -->
          <div class="mb-4">
            <div
              class="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-3 rounded-md"
            >
              <p class="flex items-center font-medium">
                <svg
                  class="w-5 h-5 mr-2 text-yellow-500"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fill-rule="evenodd"
                    d="M8.257 3.099c.766-1.36 2.72-1.36 3.486 0l6.588 11.7c.75 1.33-.213 3-1.743 3H3.415c-1.53 0-2.493-1.67-1.743-3l6.585-11.7zM11 14a1 1 0 11-2 0 1 1 0 012 0zm-1-2a1 1 0 01-1-1V7a1 1 0 112 0v4a1 1 0 01-1 1z"
                    clip-rule="evenodd"
                  />
                </svg>
                We will contact shortlisted candidates via email/phone.
              </p>
            </div>
          </div>
  
          <!-- Submit Button -->
          <div class="flex justify-end">
            <button
              type="submit"
              class="group w-full mt-2 flex items-center justify-center space-x-2 px-4 py-2 bg-yellow-500 text-white font-semibold text-sm rounded-full shadow-md hover:bg-yellow-500 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-opacity-75 transition duration-300 ease-in-out transform hover:-translate-y-1 hover:shadow-lg"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span class="hidden sm:inline">Submit Application</span>
              <span class="sm:hidden">Apply</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>

  <!-- Internship Details Modal -->
  <Teleport to="body">
    <div
      v-show="showInternshipDetails"
      class="fixed inset-0 bg-black bg-opacity-50 z-[60] flex items-center justify-center p-4"
    >
      <div
        class="bg-white internship-modal w-full max-w-lg rounded-[20px] shadow-xl p-6"
        @click.stop
      >
        <!-- Modal Header -->
        <div class="flex justify-between items-center mb-4">
          <h2 class="text-2xl font-bold text-gray-800">
            📋 Internship Opportunity (Details)
          </h2>
          <button
            @click="closeinfomodal"
            class="text-gray-600 hover:text-gray-800"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
  
        <!-- Language Toggle -->
        <div class="flex justify-center mb-4">
          <button
            @click="currentLanguage = 'en'"
            :class="[
              'px-4 py-2 font-semibold rounded-full',
              currentLanguage === 'en'
                ? 'bg-yellow-500 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300',
            ]"
          >
            English
          </button>
          <button
            @click="currentLanguage = 'ur'"
            :class="[
              'px-4 py-2 font-semibold rounded-full ml-2',
              currentLanguage === 'ur'
                ? 'bg-yellow-500 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300',
            ]"
          >
            اردو
          </button>
        </div>
  
        <!-- Modal Content -->
        <div v-if="currentLanguage === 'en'" class="text-gray-700 space-y-4">
          <p>
            We have <strong>3 to 5 internship slots</strong> available for
            developers. The complete process and criteria are as follows:
          </p>
  
          <h3 class="text-lg font-semibold text-gray-800">Internship Process (Step-by-Step)</h3>
          <ol class="list-decimal list-inside space-y-2">
            <li><strong>Step 1: Application</strong> - Submit your application through the provided form or email.</li>
            <li><strong>Step 2: Initial Review</strong> - We will review your resume/CV and qualification details.</li>
            <li><strong>Step 3: Contact</strong> - Shortlisted candidates will be contacted via phone call or email.</li>
            <li><strong>Step 4: Interview</strong> - You will be invited for an online or on-site interview.</li>
            <li><strong>Step 5: Final Selection</strong> - Selected candidates will receive an official internship offer.</li>
            <li><strong>Step 6: Training Program</strong> - Selected interns will undergo training to enhance their skills.</li>
          </ol>
  
          <h3 class="text-lg font-semibold text-gray-800">Internship Criteria</h3>
          <ul class="list-disc list-inside space-y-2">
            <li>Fresh graduates or final year students are encouraged to apply.</li>
            <li>Good communication skills are a plus.</li>
            <li>Eagerness to learn and grow professionally.</li>
            <li>Available for the internship period (duration will be informed during the process).</li>
          </ul>
        </div>
  
        <div dir="rtl"v-if="currentLanguage === 'ur'" class="text-gray-700 space-y-4 text-right">
          <p>
            ہمارے پاس <strong>3 سے 5</strong> ڈویلپرز کے لیے انٹرن شپ کی جگہیں دستیاب ہیں۔ مکمل عمل اور معیار درج ذیل ہے:
          </p>
  
      <h3 class="text-lg font-semibold text-gray-800">انٹرن شپ کا عمل</h3>
      <ul class="list-disc list-inside space-y-2">
        <li><strong>درخواست دینا</strong> - فارم یا ای میل کے ذریعے اپنی درخواست جمع کروائیں۔</li>
        <li><strong>ابتدائی جانچ پڑتال</strong> - آپ کے ریزیومے/سی وی اور تعلیمی قابلیت کا جائزہ لیا جائے گا۔</li>
        <li><strong>رابطہ کرنا</strong> - شارٹ لسٹ ہونے والے امیدواروں سے فون کال یا ای میل کے ذریعے رابطہ کیا جائے گا۔</li>
        <li><strong>انٹرویو</strong> - آن لائن یا آفس میں انٹرویو کے لیے بلایا جائے گا۔</li>
        <li><strong>حتمی انتخاب</strong> - منتخب امیدواروں کو انٹرن شپ آفر دی جائے گی۔</li>
        <li><strong>تربیتی پروگرام</strong> - منتخب انٹرنز کو مہارت بڑھانے کے لیے تربیت دی جائے گی۔</li>
      </ul>
  
      <h3 class="text-lg font-semibold text-gray-800 mt-6">انٹرن شپ کا معیار</h3>
      <ul class="list-disc list-inside space-y-2">
        <li>تازہ گریجویٹس یا آخری سال کے طلبہ درخواست دے سکتے ہیں۔</li>
        <li>اچھی کمیونیکیشن اسکلز ہونا اضافی خوبی ہے۔</li>
        <li>سیکھنے اور پروفیشنل گروتھ کا جذبہ ہونا چاہیے۔</li>
        <li>انٹرن شپ کے دورانیے کے لیے دستیاب ہونا ضروری ہے (مدت انٹرویو کے دوران بتائی جائے گی)۔</li>
      </ul>
        </div>
  
        <!-- Close Button -->
        <div class="flex justify-end mt-6">
          <button
            @click="closeinfomodal"
            class="bg-yellow-500 hover:bg-yellow-600 text-white font-semibold py-2 px-6 rounded-full shadow-md transition-all duration-300 ease-in-out"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </Teleport>

</template>

<script setup>
import { internshipApi } from "@/api/modules/internship.api";
import { useBusinessStore } from "../store/businessStore";
import { ref, reactive, computed, onMounted, onBeforeUnmount } from "vue";
import moment from "moment-timezone";
import ShapeImage from "../components/home/ShapeImage.vue";
import ProductCard from "../components/home/ProductCard.vue";
import { isSoldOut } from "@/lib/stock";
import http from "@/api/http";
import { useCartStore } from "../store/cartStore";
import { useRouter } from "vue-router";
import StoreClosedPopUp from "../components/StoreClosedPopUp.vue";
import { useAuthStore } from "../stores/authStore";
import { useCarouselStore } from "../store/useCarousel";
import { API_BASE_URL } from "@/config/api";
import { shopImage } from "@/api/modules/business.api";
import { toast } from "vue3-toastify";

const businessStore = useBusinessStore();
const selectedService = ref("Grocery");
const router = useRouter();
const shopsSection = ref(null);
const isLoading = ref(true);
const authStore = useAuthStore();

const showStoreClosedPopup = ref(false);
const pendingBusinessId = ref(null);
const pendingBusinessName = ref(null);
const showformmodal = ref(false);
const showInternshipDetails = ref(false);
const currentLanguage = ref('en'); 

const closeformmodal = () => {
    showformmodal.value = false;
};

const showinfoModal = () => {
    showInternshipDetails.value = true;
};

const closeinfomodal = () => {
    showInternshipDetails.value = false;
};

const formData = ref({
  full_name: '',
  email: '',
  phone: '',
  portfolio_url: '',
  academic_info: '',
});

const submitInternshipApplication = async () => {
  //check if user is authenticated
  if (!authStore.isAuthenticated) {
    toast.error('Please log in to apply for the internship.');
    setTimeout(() => {
      router.push('/login');
    }, 2000);
    return;
  }
    try {
        const response = await internshipApi.apply({
            full_name: formData.value.full_name,
            email: formData.value.email,
            phone: formData.value.phone,
            portfolio_url: formData.value.portfolio_url,
            academic_info: formData.value.academic_info,
        });
        toast.success(response.data.message);
        // Reset form data after submission
        formData.value = {
          full_name: '',
          email: '',
          phone: '',
          portfolio_url: '',
          academic_info: '',
        };
        closeformmodal();
    } catch (error) {
        console.error(error);
        toast.error('Failed to submit application. Please try again.');
    }
};

const handleBusinessClick = (category) => {
  if (!isOpen(category.opening_time, category.closing_time, category.is_closed)) {
    showStoreClosedPopup.value = true;
    pendingBusinessId.value = category.id;
    pendingBusinessName.value = category.name;
    return;
  }

  // If store is open, navigate directly
  router.push({
    name: "CategoryPage",
    params: { id: category.id },
    query: { title: category.name },
  });
};

const handleStoreClosedConfirm = () => {
  showStoreClosedPopup.value = false;
  router.push({
    name: "CategoryPage",
    params: { id: pendingBusinessId.value },
    query: { title: pendingBusinessName.value },
  });
};

const handleStoreClosedCancel = () => {
  showStoreClosedPopup.value = false;
  pendingBusinessId.value = null;
  pendingBusinessName.value = null;
};

const scrollToShops = () => {
  if (shopsSection.value) {
    shopsSection.value.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
};


// "18:00" -> "6:00 PM"
const formatTime = (t) => {
  const m = moment(t, ["HH:mm", "HH:mm:ss", "hh:mm:ssA"]);
  return m.isValid() ? m.format("h:mm A") : t;
};

// ---- Mobile-style home data ----
const cartStore = useCartStore();

const rawCategories = ref([]);
const randomGroups = ref([]);
const selectedCategoryId = ref(localStorage.getItem("homeCategory") || "");

const toUrl = (value, uploadsPrefix = true) => {
  if (!value) return "";
  if (/^https?:\/\//.test(value)) return value;
  let path = String(value).replace(/^\/be\/uploads\//, "/uploads/").replace(/^\/uploads\/uploads\//, "/uploads/");
  if (!path.startsWith("/")) path = uploadsPrefix ? `/uploads/${path}` : `/${path}`;
  return `${API_BASE_URL}${path}`;
};

const categories = computed(() =>
  rawCategories.value
    .filter((c) => c.status !== "inactive")
    .map((c) => ({
      id: String(c.id || c._id),
      name: c.name,
      subtitle: c.subtitle || "",
      imageUri: toUrl(c.image_url || c.image),
    }))
);
const selectedCategory = computed(() => categories.value.find((c) => c.id === selectedCategoryId.value) || null);

const selectCategory = (cat) => {
  selectedCategoryId.value = selectedCategoryId.value === cat.id ? "" : cat.id;
  localStorage.setItem("homeCategory", selectedCategoryId.value);
};

// Biggest running discount among the shown shops (open ones first) → promo banner
const featuredStore = computed(() => {
  const withDiscount = filteredRestaurants.value.filter((b) => Number(b.discount) > 0);
  if (!withDiscount.length) return null;
  return [...withDiscount].sort(
    (a, b) =>
      Number(isOpen(b.opening_time, b.closing_time, b.is_closed)) - Number(isOpen(a.opening_time, a.closing_time, a.is_closed)) ||
      Number(b.discount) - Number(a.discount)
  )[0];
});

const productPrice = (p) => {
  const base = Number(p?.price || 0);
  const d = Number(p?.discount || 0);
  if (!d) return base;
  return Math.max(0, p?.discount_type === "flat" ? base - d : base - (base * d) / 100);
};

const products = computed(() => {
  const names = {};
  const shops = {};
  (businessStore.businesses || []).forEach((b) => {
    names[String(b._id || b.id)] = b.name;
    shops[String(b._id || b.id)] = b;
  });
  // Short "Closed" reason for the card ("" while the shop is open or unknown).
  const closedText = (b) => {
    if (!b || isOpen(b.opening_time, b.closing_time, b.is_closed)) return "";
    if (b.is_closed || !b.opening_time) return "Closed for now";
    return `Opens ${formatTime(b.opening_time)}`;
  };
  return randomGroups.value.flatMap((g) =>
    (g.products || []).map((p) => {
      const bid = String(p.business_id?._id || p.business_id || g._id || "");
      const discount = Number(p.discount || 0);
      return {
        id: String(p._id || p.id),
        businessId: bid,
        name: p.title || "Product",
        store: p.business_id?.name || names[bid] || "SHOP365 Provider",
        price: productPrice(p),
        originalPrice: discount > 0 ? Number(p.price || 0) : null,
        discount,
        discountType: p.discount_type || "percentage",
        imageUri: toUrl(p.image_url || p.image),
        soldOut: isSoldOut(p),
        closed: closedText(shops[bid]),
      };
    })
  );
});

const carouselStore = useCarouselStore();
const bannerIndex = ref(0);
const bannerImages = computed(() =>
  (carouselStore.images || [])
    .filter((img) => img && img.is_active !== false && (img.image_url || img.image_path))
    .map((img) => ({
      id: String(img._id || img.id),
      title: img.title || "",
      src: toUrl(img.image_path && /^https?:/.test(img.image_path) ? img.image_path : img.image_url || img.image_path),
    }))
);
let bannerTimer = null;
const startBannerRotation = () => {
  clearInterval(bannerTimer);
  bannerTimer = setInterval(() => {
    if (bannerImages.value.length > 1) {
      bannerIndex.value = (bannerIndex.value + 1) % bannerImages.value.length;
    }
  }, 5000);
};
onBeforeUnmount(() => clearInterval(bannerTimer));

// Category pictures shown big on the right of the yellow banner
const promoImages = computed(() => categories.value.map((c) => c.imageUri).filter(Boolean).slice(0, 3));

const openShopsCount = computed(
  () => filteredRestaurants.value.filter((b) => isOpen(b.opening_time, b.closing_time, b.is_closed)).length
);

// ---- Desktop hero ----
const heroSearch = ref("");
// right side of the hero: today's best discount (shop deal first, then a product deal)
const hiddenPics = reactive(new Set());
const heroDeal = computed(() => {
  const store = featuredStore.value;
  if (store) {
    return {
      prefix: "Up to",
      num: String(Number(store.discount)),
      unit: "%",
      title: store.name,
      text: "On your order from this shop",
      image: shopImage(store),
      cta: "Order now",
      open: () => handleBusinessClick(store),
    };
  }
  const p = [...products.value].filter((x) => x.discount > 0).sort((a, b) => b.discount - a.discount)[0];
  if (!p) return null;
  return {
    prefix: "Save",
    cur: p.discountType === "flat" ? "Rs" : "",
    num: String(p.discount),
    unit: p.discountType === "flat" ? "" : "%",
    title: p.name,
    price: p.price,
    oldPrice: p.originalPrice,
    image: p.imageUri,
    cta: "Get this deal",
    open: () => openProduct(p),
  };
});
const goSearch = () => router.push({ name: "Search", query: heroSearch.value ? { q: heroSearch.value } : {} });

const openProduct = (p) => {
  router.push({ name: "ProductDetailsPage", params: { id: p.id }, query: { business_id: p.businessId } });
};

async function loadHomeExtras() {
  try {
    const [cats, rand] = await Promise.all([http.get("/categories"), http.get("/random-products")]);
    rawCategories.value = cats.data?.data || [];
    randomGroups.value = rand.data?.data || [];
  } catch (error) {
    console.error("Failed to load home sections", error);
  }
}

const deliveryTimeLabel = (t) => (/^\d+(\s*-\s*\d+)?$/.test(String(t).trim()) ? `${String(t).trim()} min` : t);

/** `closedNow`: the shop pressed "Close shop now", whatever its hours say. */
const isOpen = (openingTime, closingTime, closedNow = false) => {
  if (closedNow) return false;
  if (!openingTime || !closingTime) return true;

  const timezone = "Asia/Karachi";
  const currentTime = moment().tz(timezone);
  const parseTime = (time) => moment.tz(time, ["HH:mm", "HH:mm:ss", "hh:mm:ssA"], timezone);

  const open = parseTime(openingTime);
  let close = parseTime(closingTime);

  if (close.isBefore(open)) {
    close.add(1, "day");
  }

  return currentTime.isAfter(open) && currentTime.isBefore(close);
};

const filteredRestaurants = computed(() => {
  const list = (businessStore.businesses || []).filter((b) => !b.parent_id && b.status !== "inactive");
  const cat = selectedCategory.value;
  if (!cat) return list;
  const catName = String(cat.name || "").toLowerCase();
  return list.filter(
    (b) =>
      String(b.category_id || "") === cat.id ||
      (!b.category_id && String(b.type || "").toLowerCase() === catName)
  );
});


onMounted(async () => {
  const serviceFromStorage = localStorage.getItem("selectedService");
  if (serviceFromStorage) {
    selectedService.value = serviceFromStorage;
  }

  try {
    await Promise.all([businessStore.getBusinesses(), loadHomeExtras(), carouselStore.fetchImages()]);
    startBannerRotation();
  } catch (error) {
    console.error("Error loading data:", error);
  } finally {
    isLoading.value = false;
  }
});
</script>

<style scoped>
/* ---- Mobile app look ---- */
.app-bg {
  background: linear-gradient(180deg, #fff3c4 0%, #fff9e6 48%, #ffffff 100%);
}
.glass-light {
  border: 1.5px solid #fff;
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}
.promo {
  min-height: 150px;
  background: linear-gradient(180deg, #ffe485 0%, #f5cb4b 100%);
}
/* ---- Desktop search strip ---- */
/* coupon: real see-through cut-outs at the tear line (x = 117px), shadow on the wrapper so the mask doesn't eat it */
.coupon-wrap {
  filter: drop-shadow(0 16px 24px rgba(120, 80, 0, 0.22));
}
.coupon {
  --cut: radial-gradient(circle 10px at 117px 0, #0000 97%, #000) top / 100% 51% no-repeat,
    radial-gradient(circle 10px at 117px 100%, #0000 97%, #000) bottom / 100% 51% no-repeat;
  -webkit-mask: var(--cut);
  mask: var(--cut);
}
.hero {
  background: linear-gradient(135deg, #ffe993 0%, #ffd84d 55%, #f5c22e 100%);
  box-shadow: 0 30px 60px -40px rgba(120, 80, 0, 0.55);
}
/* product pictures on the promo: soft drop shadow so they pop off the yellow */
.promo-pic {
  object-fit: contain;
  filter: drop-shadow(0 8px 10px rgba(120, 80, 0, 0.18));
}
.badge {
  background: #182131;
}
/* Yellow button sitting in the image notch (same spot as the mobile card) */
.notch-btn {
  position: absolute;
  left: calc(6px + (100% - 12px) * 0.8857);
  top: calc(6px + (100% - 12px) * 0.845);
  width: calc((100% - 12px) * 0.274);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #fcd34d 0%, #eab308 100%);
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  scrollbar-width: none;
}

/* Responsive modal styles */
@media (max-width: 768px) {
  .internship-modal {
    width: 90%;
    max-height: 80vh; 
    overflow-y: auto; 
  }
}

@media (min-width: 769px) {
  .internship-modal {
    width: 50%;
    max-height: 70vh;
    overflow-y: auto; 
  }
}

.animate-pulse-glow {
    animation: pulse-glow 1.5s infinite;
}

@keyframes pulse-glow {

    0%,
    100% {
        box-shadow: 0 0 0 0 rgba(255, 215, 0, 0.4);
        transform: scale(1);
    }

    50% {
        box-shadow: 0 0 10px 5px rgba(255, 215, 0, 0.6);
        transform: scale(1.05);
    }
}

/* Responsive Category Link Styles */
.category-link {
  height: 100%; /* Change from fixed height to full height */
  display: flex;
  flex-direction: column;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.category-link:hover {
  transform: scale(1.05);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
}

.category-image-container {
  position: relative;
  padding-top: 56.25%; /* 16:9 aspect ratio for responsive image container */
  width: 100%;
}

.category-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Ensure content is flexible and doesn't overflow */
.category-link > div:last-child {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1rem;
}

/* Improve text handling */
.category-link h1 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Make rating and status more flexible */
.category-link .rating-container {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.category-link .rating-container > * {
  margin-right: 0.25rem;
}

/* Responsive adjustments for small screens */
@media (max-width: 640px) {
  .category-link {
    height: auto; /* Allow natural height on small screens */
  }

  .category-image-container {
    padding-top: 66.66%; /* Slightly taller aspect ratio for mobile */
  }

  .category-link h1 {
    font-size: 1rem; /* Smaller font size on mobile */
    height: auto;
  }

  .category-link .rating-container {
    flex-wrap: nowrap;
    overflow-x: auto;
    max-width: 100%;
  }
}

@keyframes shimmer {
  0% {
    background-position: -1000px 0;
  }

  100% {
    background-position: 1000px 0;
  }
}

.animate-pulse {
  animation: shimmer 2s infinite linear;
  background: linear-gradient(to right, #f6f7f8 8%, #edeef1 18%, #f6f7f8 33%);
  background-size: 1000px 100%;
}

.loader {
  display: flex;
  justify-content: center;
}

.loader span {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin: 0 5px;
  background-color: rgb(234 179 8);
  /* Change color as needed */
  border-radius: 50%;
  animation: bounce 0.6s infinite alternate;
}

.loader span:nth-child(2) {
  animation-delay: 0.2s;
}

.loader span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes bounce {
  0% {
    transform: translateY(0);
  }

  100% {
    transform: translateY(-15px);
  }
}
</style>

