<script setup lang="ts">
import {ref, onMounted} from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {Location, RouteData} from '../types';
import {getRainScore, sampleRoutePoints} from "../services/utility.ts";
import {getRoute, getTrulyDiverseRoutes, openInExternalMaps} from "../services/routingService.ts";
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

// Search Bar Ref
const searchBar = ref<InstanceType<typeof SearchBar> | null>(null);

// Favorites State
const homeLocation = ref<Location | null>(null);
const workLocation = ref<Location | null>(null);
const settingFavorite = ref<'home' | 'work' | null>(null);

// Markers & Layers
let userMarker: L.Marker | null = null;
let destinationMarker: L.Marker | null = null;
let routeLayers: L.GeoJSON[] = [];
const rainMarkers: L.Marker[] = [];

// --- FAVORITES LOGIC ---

const loadFavorites = () => {
  const home = localStorage.getItem('rfn_home');
  const work = localStorage.getItem('rfn_work');
  if (home) homeLocation.value = JSON.parse(home);
  if (work) workLocation.value = JSON.parse(work);
};

const saveFavorite = (type: 'home' | 'work', location: Location) => {
  if (type === 'home') {
    homeLocation.value = location;
    localStorage.setItem('rfn_home', JSON.stringify(location));
  } else {
    workLocation.value = location;
    localStorage.setItem('rfn_work', JSON.stringify(location));
  }
  settingFavorite.value = null; // Exit setting mode
};

const handleFavoriteClick = (type: 'home' | 'work') => {
  const target = type === 'home' ? homeLocation.value : workLocation.value;

  if (target) {
    // Navigate to favorite
    onDestinationSelected(target);
    findRoute();
  } else {
    // Enter setting mode
    settingFavorite.value = type;
  }
};

const cancelSettingFavorite = () => {
  settingFavorite.value = null;
};

// --- CORE LOGIC ---

const resetMap = () => {
  // Clear map layers
  routeLayers.forEach(l => l.remove());
  routeLayers = [];

  rainMarkers.forEach(m => m.remove());
  rainMarkers.length = 0;

  if (destinationMarker) {
    destinationMarker.remove();
    destinationMarker = null;
  }

  // Reset state
  destination.value = null;
  routes.value = [];
  isEverywhereRainy.value = false;

  // Clear SearchBar
  if (searchBar.value) {
    searchBar.value.clear();
  }

  // Center on user if available
  if (userLocation.value && map.value) {
    map.value.setView([userLocation.value.lat, userLocation.value.lng], 13);
  }
};

const handleStartNavigation = () => {
  openInExternalMaps(routes.value[0].route);
}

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

    routes.value = analyzedRoutes.map((r, index) => ({
      ...r,
      isBest: index === 0
    }));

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
    const alternatives = await getTrulyDiverseRoutes(userLocation.value, destination.value, {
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
  map.value.fitBounds(bounds, {
    paddingBottomRight: [0, 400], // 400px di spazio in basso per la Bottom Sheet
    paddingTopLeft: [0, 50],      // 50px di margine in alto per la Search Bar
    duration: 1.5                 // Animazione fluida
  });
};

// --- MAP INITIALIZATION ---

const initMap = () => {
  if (!mapContainer.value) return;

  // Initialize map centered on user location if available, otherwise default (Rome)
  const initialLat = userLocation.value?.lat || 41.9028;
  const initialLng = userLocation.value?.lng || 12.4964;

  map.value = L.map(mapContainer.value, {
    zoomControl: false // Hide default controls for mobile look
  }).setView([initialLat, initialLng], 13);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '© OpenStreetMap, © CartoDB',
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(map.value as L.Map);

  // Add user marker immediately if location is available
  if (userLocation.value) {
    addUserMarker(userLocation.value.lat, userLocation.value.lng);
  }

  map.value.on('click', (e: L.LeafletMouseEvent) => {
    if (settingFavorite.value) {
       // Optional: handle map click for favorite setting
    }
    setDestination(e.latlng.lat, e.latlng.lng);
  });
};

const addUserMarker = (lat: number, lng: number) => {
  if (!map.value) return;

  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
  } else {
    userMarker = L.marker([lat, lng], {
      icon: L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
      })
    }).addTo(map.value as L.Map).bindPopup("You are here");
  }
};

const getLocation = () => {
  if (!navigator.geolocation) {
    // If geolocation not supported, still init map
    initMap();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const {latitude, longitude} = position.coords;
      userLocation.value = {lat: latitude, lng: longitude};

      // If map is already initialized, update view and marker
      if (map.value) {
        map.value.setView([latitude, longitude], 15);
        addUserMarker(latitude, longitude);
      } else {
        // If map not initialized yet (shouldn't happen with current logic, but safe to handle)
        initMap();
      }
    },
    (error) => {
      console.error("Error getting location", error);
      // Init map anyway on default location
      if (!map.value) initMap();
    }
  );
};

const setDestination = (lat: number, lng: number) => {
  const place = { lat, lng, name: 'Selected Location' };

  if (settingFavorite.value) {
    saveFavorite(settingFavorite.value, place);
    return;
  }

  destination.value = place;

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
  if (settingFavorite.value) {
    saveFavorite(settingFavorite.value, place);
    return;
  }

  destination.value = place;
  setDestination(place.lat, place.lng);
  if (map.value) map.value.flyTo([place.lat, place.lng], 14);
};

onMounted(() => {
  loadFavorites();
  // We initialize the map first, then try to get location to update it
  // This ensures the map appears immediately even if location takes time
  initMap();
  getLocation();
});
</script>

<template>
  <div class="app-container">

    <!-- Floating Search Bar -->
    <div class="search-overlay">
      <div class="search-row">
        <SearchBar
          ref="searchBar"
          @place-selected="onDestinationSelected"
          :placeholder="settingFavorite ? `Search address for ${settingFavorite === 'home' ? 'Home' : 'Work'}...` : 'Search destination'"
        />
        <button v-if="destination && !settingFavorite" @click="resetMap" class="clear-btn" aria-label="Clear search">
          ✕
        </button>
      </div>

      <div v-if="settingFavorite" class="setting-mode-banner">
        Setting {{ settingFavorite === 'home' ? 'Home' : 'Work' }} Address
        <button @click="cancelSettingFavorite" class="cancel-btn">Cancel</button>
      </div>
    </div>

    <!-- Fullscreen Map -->
    <div ref="mapContainer" class="leaflet-map"></div>

    <div v-if="isCalculating" class="loading-overlay"></div>

    <!-- Bottom Sheet -->
    <BottomSheet>

      <!-- Empty State / Favorites -->
      <div v-if="!destination" class="placeholder-state">
        <h3 class="welcome-text">Where to?</h3>

        <div class="favorites-grid">
          <div class="fav-card" @click="handleFavoriteClick('home')">
            <div class="fav-content">
              <span class="fav-icon">🏠</span>
              <div class="fav-info">
                <span class="fav-title">Home</span>
                <span class="fav-subtitle">{{ homeLocation ? 'Go now' : 'Tap to set' }}</span>
              </div>
            </div>
            <div class="fav-arrow">→</div>
          </div>

          <div class="fav-card" @click="handleFavoriteClick('work')">
            <div class="fav-content">
              <span class="fav-icon">💼</span>
              <div class="fav-info">
                <span class="fav-title">Work</span>
                <span class="fav-subtitle">{{ workLocation ? 'Go now' : 'Tap to set' }}</span>
              </div>
            </div>
            <div class="fav-arrow">→</div>
          </div>
        </div>

        <p class="hint-text">Tap the map or search to start.</p>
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
            <button @click="handleStartNavigation" class="btn-navigation">
              🚗 Apri in Google Maps
            </button>
            <button
                class="primary-btn"
                @click="findRoute"
                :disabled="isCalculating"
            >
              <span v-if="isCalculating">Analyzing...</span>
              <span v-else>Find route</span>
            </button>
            <button
                class="primary-btn"
                @click="findBestRoute"
                :disabled="isCalculating"
            >
              <span v-if="isCalculating">Analyzing...</span>
              <span v-else>Go Dry</span>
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
  z-index: 0;
}

.search-overlay {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  width: 90%;
  max-width: 480px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.clear-btn {
  background: white;
  border: none;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 1.2rem;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  color: #7f8c8d;
  cursor: pointer;
  flex-shrink: 0;
}

.setting-mode-banner {
  background: #34495e;
  color: white;
  padding: 10px 16px;
  border-radius: 12px;
  font-size: 0.9rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  backdrop-filter: blur(10px);
}

.cancel-btn {
  background: rgba(255,255,255,0.2);
  border: none;
  color: white;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.placeholder-state {
  padding: 20px 4px;
}

.welcome-text {
  font-size: 1.5rem;
  font-weight: 700;
  color: #2c3e50;
  margin-bottom: 24px;
  padding-left: 8px;
}

.favorites-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 32px;
}

.fav-card {
  background: white;
  border-radius: 16px;
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  border: 1px solid transparent;
}

.fav-card:active {
  transform: scale(0.96);
  background: #f8fbff;
}

.fav-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.fav-icon {
  font-size: 1.6rem;
  background: #f0f4f8;
  width: 40px;
  height: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
}

.fav-info {
  display: flex;
  flex-direction: column;
}

.fav-title {
  font-weight: 700;
  font-size: 1rem;
  color: #2c3e50;
}

.fav-subtitle {
  font-size: 0.8rem;
  color: #95a5a6;
  font-weight: 500;
}

.fav-arrow {
  color: #bdc3c7;
  font-weight: bold;
}

.hint-text {
  text-align: center;
  color: #95a5a6;
  font-size: 0.9rem;
}

.controls-row {
  display: flex;
  row-gap: 1rem;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 0 8px;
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