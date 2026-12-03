<template>
  <!-- Live delivery map (Google Maps): rider moves in real time → delivery address -->
  <div class="relative h-full w-full">
    <div v-show="!fallback" ref="el" class="h-full w-full" />
    <!-- No API key / key rejected: keyless Google embed pinned on the rider (or the address) -->
    <iframe
      v-if="fallback"
      :src="embedSrc"
      class="h-full w-full border-0"
      loading="lazy"
      referrerpolicy="no-referrer-when-downgrade"
      title="Delivery map"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { loadGoogleMaps, onGoogleMapsAuthFailure } from "@/lib/googleMaps";

const props = defineProps({
  /** { latitude, longitude } or null while the rider hasn't reported yet */
  rider: { type: Object, default: null },
  /** { latitude, longitude } of the delivery address */
  destination: { type: Object, required: true },
});

const el = ref(null);
const fallback = ref(false);
let gm = null;
let map = null;
let riderMarker = null;
let line = null;
let framed = false;
let stopAuthWatch = null;

const valid = (p) => p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);
const ll = (p) => ({ lat: p.latitude, lng: p.longitude });

const embedSrc = computed(() => {
  const p = valid(props.rider) ? props.rider : props.destination;
  return `https://maps.google.com/maps?q=${p.latitude},${p.longitude}&z=15&output=embed`;
});

// Same look as the app: yellow rider dot, dark home pin.
const svgUrl = (svg) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
const RIDER_SVG = svgUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">' +
    '<circle cx="22" cy="22" r="20" fill="#EAB308" fill-opacity="0.28"/>' +
    '<circle cx="22" cy="22" r="10" fill="#EAB308" stroke="#fff" stroke-width="3.5"/></svg>',
);
const HOME_SVG = svgUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48">' +
    '<path d="M20 46s16-14.5 16-26A16 16 0 0 0 4 20c0 11.5 16 26 16 26z" fill="#141414" stroke="#fff" stroke-width="2.5"/>' +
    '<g fill="none" stroke="#EAB308" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" transform="translate(11 10) scale(0.75)">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></g></svg>',
);

function frame() {
  if (!map) return;
  const pts = [props.destination, props.rider].filter(valid).map(ll);
  if (pts.length > 1) {
    const bounds = new gm.LatLngBounds();
    pts.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 48);
    // Don't zoom in too far when rider and address are very close.
    gm.event.addListenerOnce(map, "idle", () => map.getZoom() > 16 && map.setZoom(16));
  } else {
    map.setCenter(pts[0]);
    map.setZoom(15);
  }
}

function drawRider() {
  if (!map) return;
  if (!valid(props.rider)) {
    riderMarker?.setMap(null);
    line?.setMap(null);
    riderMarker = line = null;
    return;
  }
  const pos = ll(props.rider);
  if (riderMarker) riderMarker.setPosition(pos);
  else {
    riderMarker = new gm.Marker({
      map,
      position: pos,
      title: "Rider",
      zIndex: 1000,
      icon: { url: RIDER_SVG, scaledSize: new gm.Size(44, 44), anchor: new gm.Point(22, 22) },
    });
  }

  const path = [pos, ll(props.destination)];
  if (line) line.setPath(path);
  else {
    // Dotted line: invisible stroke + repeated dot symbols.
    line = new gm.Polyline({
      map,
      path,
      strokeOpacity: 0,
      icons: [{ icon: { path: gm.SymbolPath.CIRCLE, scale: 2.5, fillColor: "#141414", fillOpacity: 1, strokeOpacity: 0 }, offset: "0", repeat: "12px" }],
    });
  }

  // Fit both once; afterwards keep the rider in view without jumping around.
  if (!framed) {
    framed = true;
    frame();
  } else if (map.getBounds() && !map.getBounds().contains(pos)) {
    map.panTo(pos);
  }
}

onMounted(async () => {
  stopAuthWatch = onGoogleMapsAuthFailure(() => (fallback.value = true));
  try {
    gm = await loadGoogleMaps();
  } catch {
    fallback.value = true;
    return;
  }
  if (!el.value) return; // unmounted while loading
  map = new gm.Map(el.value, {
    center: ll(props.destination),
    zoom: 15,
    disableDefaultUI: true,
    zoomControl: true,
    zoomControlOptions: { position: gm.ControlPosition.RIGHT_BOTTOM },
    clickableIcons: false,
    gestureHandling: "cooperative",
  });
  new gm.Marker({
    map,
    position: ll(props.destination),
    title: "Delivery address",
    icon: { url: HOME_SVG, scaledSize: new gm.Size(40, 48), anchor: new gm.Point(20, 46) },
  });
  frame();
  drawRider();
});

watch(() => [props.rider?.latitude, props.rider?.longitude], drawRider);

onBeforeUnmount(() => {
  stopAuthWatch?.();
  riderMarker?.setMap(null);
  line?.setMap(null);
  map = riderMarker = line = null;
});

/** Re-centre on rider + address (used by the "recentre" button). */
defineExpose({ frame, fallback });
</script>
