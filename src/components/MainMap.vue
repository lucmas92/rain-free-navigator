<script setup lang="ts">
import {ref, onMounted} from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {Location, RouteData} from '../types';
import {getRainScore, sampleRoutePoints} from "../services/utility.ts";
import {getAlternativeRoutes, getRoute} from "../services/routingService.ts";
import {checkRainForPoints} from "../services/weatherService.ts";
import SearchBar from "./SearchBar.vue";
import BottomSheet from "./BottomSheet.vue";
import RouteSummaryCard from "./RouteSummaryCard.vue";

// --- Reactive State ---
const mapContainer = ref<HTMLElement | null>(null);
const avoidTolls = ref(false);
const isEverywhereRainy = ref(false);
const isCalculating = ref(false);

const map = ref<L.Map | null>(null);
const userLocation = ref<Location | null>(null);
const destination = ref<Location | null>(null);
const routes = ref<{ route: RouteData; totalRain: number; isBest: boolean; }[]>([]);

// Markers & Layers
let userMarker: L.Marker | null = null;
let destinationMarker: L.Marker | null = null;
let routeLayers: L.GeoJSON[] = [];
const rainMarkers: L.Marker[] = [];

// --- CORE LOGIC ---

const findRoute = async () => {
  if (!userLocation.value || !destination.value) return;

  isCalculating.value = true;
  isEverywhereRainy.value = false;
  routes.value = [];

  try {
    // 1. Get Route
    const currentRoute = await getRoute(userLocation.value, destination.value, {
      avoidTolls: avoidTolls.value
    });

    // 2. Analyze Weather
    const analyzedRoutes = await Promise.all([currentRoute].map(async (route) => {
      const score = await getRainScore(route);
      return {route, totalRain: score.totalRain};
    }));

    const analyzedRoute = analyzedRoutes[0]
    renderRouteOnMap(analyzedRoute.route, analyzedRoute.totalRain);
    addRainMarkers(analyzedRoute.route);

  } catch (e) {
    console.error(e);
    alert("Unable to calculate routes. Please try again.");
  } finally {
    isCalculating.value = false;
  }
}

const findBestRoute = async () => {
  if (!userLocation.value || !destination.value) return;

  isCalculating.value = true;
  isEverywhereRainy.value = false;
  routes.value = [];

  // Clear previous rain markers
  rainMarkers.forEach(m => m.remove());
  rainMarkers.length = 0;

  // Clear previous routes
  routeLayers.forEach(l => l.remove());
  routeLayers = [];

  try {
    // 1. Get Alternatives
    const alternatives = await getAlternativeRoutes(userLocation.value, destination.value, {
      avoidTolls: avoidTolls.value
    });

    // 2. Analyze Weather
    const analyzedRoutes = await Promise.all(alternatives.map(async (route) => {
      const score = await getRainScore(route);
      return {route, totalRain: score.totalRain};
    }));

    // 3. Sort by Rain (Ascending)
    analyzedRoutes.sort((a, b) => a.totalRain - b.totalRain);

    // 4. Mark Best Route
    const bestOption = analyzedRoutes[0];
    if (bestOption.totalRain > 0) {
      isEverywhereRainy.value = true;
    }

    // Store for UI
    routes.value = analyzedRoutes.map((r, index) => ({
      ...r,
      isBest: index === 0
    }));

    // 5. Render Best Route on Map
    renderRouteOnMap(bestOption.route, bestOption.totalRain);

    // 6. Add Rain Markers
    addRainMarkers(bestOption.route);

  } catch (e) {
    console.error(e);
    alert("Unable to calculate routes. Please try again.");
  } finally {
    isCalculating.value = false;
  }
};

const addRainMarkers = async (route: RouteData) => {
  const points = sampleRoutePoints(route, 900);
  const weather = await checkRainForPoints(points);

  if (!map.value) return;

  weather.forEach(p => {
    if (p.precipitation >= 0.1) {
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'rain-marker-custom',
          html: '<div style="font-size: 24px;">🌧️</div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        })
      }).addTo(map.value as L.Map).bindPopup(`Rain expected: ${p.precipitation}mm`);

      rainMarkers.push(marker);
    }
  });
};

const renderRouteOnMap = (route: RouteData, rainAmount: number) => {
  if (!map.value) return;

  // Clear ONLY previous route layers, keep markers
  routeLayers.forEach(l => l.remove());
  routeLayers = [];

  const isRainy = rainAmount > 0.1;

  const layer = L.geoJSON(route.geometry, {
    style: {
      color: isRainy ? '#e74c3c' : '#2ecc71',
      weight: 6,
      opacity: 0.8,
      dashArray: isRainy ? '10, 10' : undefined // Dashed line if rainy
    }
  }).addTo(map.value as L.Map);

  routeLayers.push(layer);

  // Fit bounds
  const bounds = layer.getBounds();
  map.value.fitBounds(bounds, {padding: [50, 50]});
};

// --- MAP INITIALIZATION ---

const initMap = () => {
  if (!mapContainer.value) return;

  map.value = L.map(mapContainer.value, {
    zoomControl: false // Hide default controls for mobile look
  }).setView([userLocation.value!.lat, userLocation.value!.lng], 14); // Default to Rome

  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '© OpenStreetMap, © CartoDB',
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(map.value as L.Map);

  map.value.on('click', (e: L.LeafletMouseEvent) => {
    setDestination(e.latlng.lat, e.latlng.lng);
  });
};

const getLocation = () => {
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition((position) => {
    const {latitude, longitude} = position.coords;
    userLocation.value = {lat: latitude, lng: longitude};

    if (map.value) {
      map.value.setView([latitude, longitude], 15);

      if (userMarker) {
        userMarker.setLatLng([latitude, longitude]);
      } else {
        userMarker = L.marker([latitude, longitude], {
          icon: L.icon({
            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41]
          })
        }).addTo(map.value as L.Map).bindPopup("You are here");
      }
    }
  });
};

const setDestination = (lat: number, lng: number) => {
  destination.value = {lat, lng};

  if (map.value) {
    if (destinationMarker) {
      destinationMarker.setLatLng([lat, lng]);
    } else {
      destinationMarker = L.marker([lat, lng], {
        icon: L.icon({
          iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41]
        })
      }).addTo(map.value as L.Map).bindPopup("Destination");
    }
  }
};

const onDestinationSelected = (place: Location) => {
  destination.value = place;
  setDestination(place.lat, place.lng);
  if (map.value) map.value.flyTo([place.lat, place.lng], 14);
};

onMounted(() => {
  getLocation();
  setTimeout(initMap, 1500);
});
</script>

<template>
  <div class="app-container">

    <!-- Floating Search Bar -->
    <div class="search-overlay">
      <SearchBar @place-selected="onDestinationSelected"/>
    </div>

    <!-- Fullscreen Map -->
    <div ref="mapContainer" class="leaflet-map"></div>

    <div v-if="isCalculating" class="loading-overlay"></div>

    <!-- Bottom Sheet -->
    <BottomSheet>

      <!-- Empty State -->
      <div v-if="!destination" class="placeholder-state">
        <h3>Where to?</h3>
        <p>Tap the map or search to start.</p>
      </div>

      <!-- Action Panel -->
      <div v-else class="action-panel">

        <!-- Controls -->
        <section class="controls-row">
          <label class="toggle-switch">
            <input type="checkbox" v-model="avoidTolls">
            <span class="slider"></span>
            <span class="label-text">No Tolls</span>
          </label>

          <div class="action-buttons">
            <button
                class="primary-btn"
                @click="findBestRoute"
                :disabled="isCalculating"
            >
              <span v-if="isCalculating">Analyzing...</span>
              <span v-else>Go Dry</span>
            </button>

            <button
                class="primary-btn"
                @click="findRoute"
                :disabled="isCalculating"
            >
              <span v-if="isCalculating">Analyzing...</span>
              <span v-else>Get Route</span>
            </button>
          </div>
        </section>

        <!-- Route Results -->
        <div v-if="routes.length > 0" class="results-section">
          <h4 class="section-title">Suggested Routes</h4>

          <div class="cards-list">
            <RouteSummaryCard
                v-for="(r, i) in routes"
                :key="i"
                :duration="r.route.duration"
                :distance="r.route.distance"
                :rainScore="r.totalRain"
                :isBest="r.isBest"
                @click="renderRouteOnMap(r.route, r.totalRain)"
            />
          </div>

          <div v-if="isEverywhereRainy" class="warning-banner">
            ⚠️ Warning: Rain is expected on all available routes.
          </div>
        </div>

      </div>
    </BottomSheet>
  </div>
</template>

<style scoped>
.app-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #f0f2f5;
}

.leaflet-map {
  width: 100%;
  height: 100%;
  z-index: 0; /* Behind everything */
}

.search-overlay {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000; /* Above map */
  width: 90%;
  max-width: 480px;
}

.placeholder-state {
  text-align: center;
  padding: 32px 16px;
  color: #95a5a6;
}

.placeholder-state h3 {
  margin-bottom: 8px;
  color: #2c3e50;
}

.controls-row {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 0 8px;
  row-gap: 1rem;
}

.action-buttons{
  display: flex;
  flex-direction: row;
  column-gap: 1rem;
}

.primary-btn {
  background: #3498db;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 12px;
  font-weight: 600;
  font-size: 1rem;
  box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
  transition: transform 0.1s;
}

.primary-btn:active {
  transform: scale(0.96);
}

.primary-btn:disabled {
  background: #bdc3c7;
  cursor: not-allowed;
  box-shadow: none;
}

/* Switch Styles */
.toggle-switch {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.toggle-switch input {
  display: none;
}

.slider {
  width: 40px;
  height: 22px;
  background-color: #bdc3c7;
  border-radius: 34px;
  position: relative;
  transition: .4s;
}

.slider:before {
  content: "";
  position: absolute;
  height: 16px;
  width: 16px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  border-radius: 50%;
  transition: .4s;
}

input:checked + .slider {
  background-color: #2ecc71;
}

input:checked + .slider:before {
  transform: translateX(18px);
}

.label-text {
  font-weight: 500;
  color: #34495e;
  font-size: 0.9rem;
}

.section-title {
  margin: 0 0 16px 8px;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #7f8c8d;
  font-weight: 700;
}

.cards-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.warning-banner {
  margin-top: 16px;
  background: #fff3cd;
  color: #856404;
  padding: 12px;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  text-align: center;
}
</style>