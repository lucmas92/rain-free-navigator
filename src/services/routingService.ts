// src/services/routingService.ts
import axios from 'axios';
import type {Location, RouteData, RouteOptions} from '../types';

const ORS_API_KEY = import.meta.env.VITE_ORS_API_KEY;
const BASE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';


export const getRoute = async (start: Location, end: Location, options: RouteOptions = {avoidTolls: false}): Promise<RouteData> => {
    try {
        const response = await axios.post(
            BASE_URL,
            {
                coordinates: [
                    [start.lng, start.lat],
                    [end.lng, end.lat]
                ],
                // Aggiungiamo le restrizioni qui
                options: {
                    avoid_features: options.avoidTolls ? ['tollways'] : []
                }
            },
            {
                headers: {
                    'Authorization': ORS_API_KEY,
                    'Content-Type': 'application/json'
                }
            }
        );

        const feature = response.data.features[0];
        return {
            geometry: feature.geometry,
            duration: feature.properties.summary.duration,
            distance: feature.properties.summary.distance,
            waypoints: feature.geometry.coordinates // Array di [lng, lat]
        };
    } catch (error) {
        console.error("Errore nel recupero del percorso:", error);
        throw error;
    }
};


export const getAlternativeRoutes = async (
    start: Location,
    end: Location,
    options: RouteOptions
): Promise<RouteData[]> => {
    const response = await axios.post(
        'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
        {
            coordinates: [[start.lng, start.lat], [end.lng, end.lat]],
            alternative_routes: {
                target_count: 3, // Chiediamo fino a 3 alternative
                share_factor: 0.6
            },
            options: {
                avoid_features: options.avoidTolls ? ['tollways'] : []
            }
        },
        {headers: {'Authorization': ORS_API_KEY}}
    );

    // Mappiamo le varie "features" (percorsi) restituite
    return response.data.features.map((f: any) => ({
        geometry: f.geometry,
        duration: f.properties.summary.duration,
        distance: f.properties.summary.distance,
        waypoints: f.geometry.coordinates
    }));
};


export const getAutocompleteSuggestions = async (text: string): Promise<Location[]> => {
    if (text.length < 3) return [];

    try {
        const response = await axios.get('https://api.openrouteservice.org/geocode/autocomplete', {
            params: {
                api_key: ORS_API_KEY,
                text: text,
                // CORREZIONE: La chiave deve essere una stringa tra virgolette
                "boundary.country": 'IT',
                size: 5
            }
        });

        // ORS restituisce i dati nel formato GeoJSON
        return response.data.features.map((f: any) => ({
            lng: f.geometry.coordinates[0],
            lat: f.geometry.coordinates[1],
            // Utilizziamo il label che contiene l'indirizzo formattato bene
            name: f.properties.label
        }));
    } catch (error) {
        console.error("Errore nell'autocompletamento:", error);
        return [];
    }
};

// Funzione per calcolare un punto deviato rispetto alla retta A -> B
const getPivotPoint = (start: Location, end: Location, side: 'left' | 'right') => {
    const midLat = (start.lat + end.lat) / 2;
    const midLng = (start.lng + end.lng) / 2;

    // Calcoliamo la direzione del vettore (differenza lat/lng)
    const dLat = end.lat - start.lat;
    const dLng = end.lng - start.lng;

    // Offset di circa 15-20km (0.15 gradi)
    const offset = side === 'right' ? 0.15 : -0.15;

    // Ruotiamo il vettore di 90 gradi per trovare la perpendicolare
    return {
        lat: midLat + (dLng * offset),
        lng: midLng - (dLat * offset)
    };
};

export const getTrulyDiverseRoutes = async (start: Location, end: Location, options: RouteOptions): Promise<RouteData[]> => {
    const pivotRight = getPivotPoint(start, end, 'right');
    const pivotLeft = getPivotPoint(start, end, 'left');

    // Prepariamo le 3 richieste in parallelo
    const requests = [
        // Rotta 1: Diretta
        axios.post(BASE_URL, {
            options: {
                avoid_features: options.avoidTolls ? ['tollways'] : []
            },
            coordinates: [[start.lng, start.lat], [end.lng, end.lat]]
        }, {headers: {'Authorization': ORS_API_KEY}}),
        // Rotta 2: Passando per Destra
        axios.post(BASE_URL, {
            options: {
                avoid_features: options.avoidTolls ? ['tollways'] : []
            },
            coordinates: [[start.lng, start.lat], [pivotRight.lng, pivotRight.lat], [end.lng, end.lat]]
        }, {headers: {'Authorization': ORS_API_KEY}}),
        // Rotta 3: Passando per Sinistra
        axios.post(BASE_URL, {
            options: {
                avoid_features: options.avoidTolls ? ['tollways'] : []
            },
            coordinates: [[start.lng, start.lat], [pivotLeft.lng, pivotLeft.lat], [end.lng, end.lat]]
        }, {headers: {'Authorization': ORS_API_KEY}})
    ];

    const results = await Promise.allSettled(requests);

    return results
        .filter(r => r.status === 'fulfilled')
        .map((r: any) => {
            const f = r.value.data.features[0];
            return {
                geometry: f.geometry,
                duration: f.properties.summary.duration,
                distance: f.properties.summary.distance,
                waypoints: f.geometry.coordinates
            };
        });
};

export const openInExternalMaps = (route: RouteData) => {
    const coords = route.waypoints; // Array di [lng, lat]

    if (coords.length < 2) return;

    const start = `${coords[0][1]},${coords[0][0]}`;
    const end = `${coords[coords.length - 1][1]},${coords[coords.length - 1][0]}`;

    // Prendiamo dei punti intermedi (es. al 25%, 50% e 75% del percorso)
    // per forzare Google Maps a seguire la nostra "rotta asciutta"
    const p1 = coords[Math.floor(coords.length * 0.25)];
    const p2 = coords[Math.floor(coords.length * 0.5)];
    const p3 = coords[Math.floor(coords.length * 0.75)];

    const waypoints = `${p1[1]},${p1[0]}|${p2[1]},${p2[0]}|${p3[1]},${p3[0]}`;

    // URL per Google Maps (funziona su Android, iOS e Web)
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${start}&destination=${end}&waypoints=${waypoints}&travelmode=driving`;

    window.open(googleMapsUrl, '_blank');
};