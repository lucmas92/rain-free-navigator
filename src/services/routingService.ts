// src/services/routingService.ts
import axios from 'axios';
import type {Location, RouteData, RouteOptions} from '../types';

const ORS_API_KEY = import.meta.env.VITE_ORS_API_KEY;
const BASE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';



export const getRoute = async (start: Location, end: Location, options: RouteOptions = { avoidTolls: false }): Promise<RouteData> => {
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
        { headers: { 'Authorization': ORS_API_KEY } }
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