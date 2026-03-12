<script setup lang="ts">
import {ref, onMounted} from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {Location, RouteData, WeatherCheckResult} from '../types';
import {getRainScore, sampleRoutePoints} from "../services/utility.ts";
import {getAlternativeRoutes, getRoute} from "../services/routingService.ts";
import {checkRainForPoints} from "../services/weatherService.ts";
import SearchBar from "./SearchBar.vue";

const emit = defineEmits(['calculate-route'])

// Stato reattivo
const mapContainer = ref<HTMLElement | null>(null);
const avoidTolls = ref(false);
const isEverywhereRainy = ref(false);
const map = ref<L.Map | null>(null);
const userLocation = ref<Location | null>(null);
const destination = ref<Location | null>(null);
const weatherResults = ref<WeatherCheckResult[]>([]);

// Marker per visualizzare i punti sulla mappa
let userMarker: L.Marker | null = null;
let destinationMarker: L.Marker | null = null;

const findBestRoute = async (data: { userLocation: Location, destination: Location }) => {
  isEverywhereRainy.value = false;

  // 1. Prendi tutte le alternative
  const alternatives = await getAlternativeRoutes(data.userLocation, data.destination, {
    avoidTolls: avoidTolls.value
  });

  // 2. Analizza il meteo per OGNI alternativa
  const analyzedRoutes = await Promise.all(alternatives.map(getRainScore));

  // 3. Ordina per pioggia (dalla meno piovosa alla più piovosa)
  analyzedRoutes.sort((a, b) => a.totalRain - b.totalRain);

  const bestOption = analyzedRoutes[0];

  // 4. Controllo critico: piove ovunque?
  if (bestOption.totalRain > 0) {
    isEverywhereRainy.value = true;
  }

  // 5. Visualizza il migliore (bestOption.route)
  renderRouteOnMap(bestOption.route, bestOption.totalRain > 0);
};

const renderRouteOnMap = (route: RouteData, isRainy: boolean) => {
  L.geoJSON(route.geometry, {
    style: {
      color: isRainy ? '#e74c3c' : '#2ecc71', // Rosso se piove, Verde se asciutto
      weight: 6,
      opacity: 0.8
    }
  }).addTo(map.value as L.Map)
}


const initMap = () => {

  if (!mapContainer.value) return;

  // Inizializza la mappa su Roma come default (sarà aggiornata col GPS)
  map.value = L.map(mapContainer.value).setView([userLocation.value!.lat, userLocation.value!.lng], 15);

  // Aggiungiamo i tasselli (tiles) di OpenStreetMap
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(map.value as L.Map);

  // Gestione click sulla mappa per impostare la destinazione
  map.value.on('click', (e: L.LeafletMouseEvent) => {
    setDestination(e.latlng.lat, e.latlng.lng);
  });
};

const getLocation = () => {
  if (!navigator.geolocation) {
    alert("Il tuo browser non supporta la geolocalizzazione");
    return;
  }

  navigator.geolocation.getCurrentPosition((position) => {
    const {latitude, longitude} = position.coords;
    userLocation.value = {lat: latitude, lng: longitude};

    if (map.value) {
      map.value.setView([latitude, longitude], 15);

      // Aggiorna o crea il marker della posizione utente
      if (userMarker) {
        userMarker.setLatLng([latitude, longitude]);
      } else {
        userMarker = L.marker([latitude, longitude], {
          icon: L.icon({
            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41]
          })
        }).addTo(map.value as L.Map).bindPopup("Tu sei qui").openPopup();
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
          shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41]
        })
      }).addTo(map.value as L.Map).bindPopup("Destinazione").openPopup();
    }
  }
};

const handleCalculateRoute = async (data: { userLocation: Location, destination: Location }) => {
  emit('calculate-route', {userLocation, destination})
  try {
    const route = await getRoute(data.userLocation, data.destination, {
      avoidTolls: avoidTolls.value
    });

    // Disegna il percorso sulla mappa
    if (map.value) {
      L.geoJSON(route.geometry, {
        style: {color: '#3498db', weight: 5, opacity: 0.7}
      }).addTo(map.value as L.Map);
    }

    // Estrai i punti per il controllo meteo
    const pointsToCheck = sampleRoutePoints(route, 900); // campioniamo ogni 15 minuti
    console.log("Punti da controllare per la pioggia:", pointsToCheck);

    // Controlla il meteo per ogni punto
    weatherResults.value = await checkRainForPoints(pointsToCheck);

    const isRainy = weatherResults.value.some(p => p.precipitation >= 0.1);

    if (map.value) {
      // Puliamo eventuali percorsi precedenti
      map.value.eachLayer((layer) => {
        if (layer instanceof L.GeoJSON) map.value?.removeLayer(layer);
      });

      renderRouteOnMap(route, isRainy)
    }

    // PROSSIMO STEP: Inviare questi punti all'API Meteo
  } catch (err) {
    alert("Impossibile calcolare il percorso");
  }
};

const onDestinationSelected = (place: Location) => {
  // 1. Aggiorna lo stato della destinazione
  destination.value = place;

  // 2. Sposta la mappa e aggiorna il marker (usando la funzione setDestination che avevamo fatto)
  setDestination(place.lat, place.lng);

  if (map.value) {
    map.value.flyTo([place.lat, place.lng], 14);
  }
};

onMounted(() => {
  getLocation();
  setTimeout(() => {
    initMap();
  }, 1000)
});
</script>

<template>
  <div class="map-wrapper">
    <div v-if="isEverywhereRainy" class="alert-warning">
      ⚠️ Attenzione: Non è stato possibile trovare un percorso completamente asciutto.
      Tutte le alternative prevedono precipitazioni.
    </div>

    <div v-else-if="weatherResults.length > 0" class="success-msg">
      ✨ Percorso ottimizzato! Abbiamo trovato una strada senza pioggia.
    </div>

    <div class="settings-panel">
      <label>
        <input type="checkbox" v-model="avoidTolls"/>
        Evita strade a pedaggio
      </label>
    </div>
    <div ref="mapContainer" class="leaflet-map"></div>

    <div class="search-overlay">
      <SearchBar @place-selected="onDestinationSelected" />
    </div>

    <div class="info-panel" v-if="userLocation && destination">
      <p>Destinazione impostata!</p>
      <button @click="handleCalculateRoute({userLocation, destination })">
        Calcola percorso asciutto
      </button>
      <button @click="findBestRoute({userLocation, destination })">
        Trova percorso migliore
      </button>
    </div>
  </div>
</template>

<style scoped>
.map-wrapper {
  position: relative;
  width: 100%;
  height: 80vh;
}

.leaflet-map {
  width: 100%;
  height: 100%;
}

.info-panel {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  background: white;
  padding: 15px;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
  text-align: center;
}

button {
  background: #3498db;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 5px;
  cursor: pointer;
}

.alert-warning {
  background-color: #fff3cd;
  color: #856404;
  border: 1px solid #ffeeba;
  padding: 15px;
  border-radius: 8px;
  margin: 10px;
  font-weight: bold;
}
</style>