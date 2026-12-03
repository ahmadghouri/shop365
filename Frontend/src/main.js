import "./style.css";
import { createApp } from "vue";
import App from "./App.vue";
import { createPinia } from "pinia";
import piniaPluginPersistedState from "pinia-plugin-persistedstate";
import { VueQueryPlugin } from "@tanstack/vue-query";
import { queryClient } from "./api/queries/query-client.js";
import router from "./routes/routes.js";
import Toast from "vue3-toastify";
import "vue3-toastify/dist/index.css";
import cordovaApp from "./main-cordova.js";
import { useAuthStore } from "./stores/authStore.js";

const initVueApp = () => {
  const app = createApp(App);

  const pinia = createPinia();
  pinia.use(piniaPluginPersistedState);
  app.use(pinia);
  app.use(VueQueryPlugin, { queryClient });
  app.use(router);
  app.use(Toast, {
    position: "top-right",
  });

  app.mount("#app");

  useAuthStore().initializeStore();
};

function onDeviceReady() {
  console.log("application ready", window);

  if (typeof window.cordova !== "undefined") {
    window.cordovaApp = new cordovaApp();
  }

  try {
    initVueApp();
  } catch (error) {
    console.log("Error initializing vue app", error);
    alert("Error initializing vue app");
  }
}

document.addEventListener("deviceready", onDeviceReady);

document.addEventListener(
  "pause",
  function () {
    console.log("application paused", window);
    window.cordovaAppkeepAwakeInterval = setInterval(function () {
      console.log("application initializing store", { window });
      useAuthStore().initializeStore();
    }, 1000 * 60);
  },
  false
);

document.addEventListener(
  "resume",
  function () {
    console.log("application resumed", window);
    clearInterval(window.cordovaAppkeepAwakeInterval);
  },
  false
);

if (typeof window.cordova === "undefined") {
  document.dispatchEvent(new CustomEvent("deviceready", {}));
}
