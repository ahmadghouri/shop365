// Loads the Google Maps JavaScript API once and shares it.
// Key comes from VITE_GOOGLE_MAPS_KEY (set in local.env / web.env / cordova.env).
export const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || "";

let loading = null;

export function loadGoogleMaps() {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error("VITE_GOOGLE_MAPS_KEY is not set"));
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    const cb = "__onGoogleMapsReady";
    window[cb] = () => {
      delete window[cb];
      resolve(window.google.maps);
    };
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&v=weekly&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("Google Maps failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Google calls this when the key is invalid / not allowed for this site. */
const authFailures = new Set();
window.gm_authFailure = () => authFailures.forEach((fn) => fn());
export function onGoogleMapsAuthFailure(fn) {
  authFailures.add(fn);
  return () => authFailures.delete(fn);
}
