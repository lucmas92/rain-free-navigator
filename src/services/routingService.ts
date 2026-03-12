// src/services/routingService.ts
import axios from 'axios';
import type { Location } from '../types';

const ORS_API_KEY = import.meta.env.VITE_ORS_API_KEY;
const BASE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';

export interface RouteData {
    geometry: any; // GeoJSON LineString
    duration: number; // secondi totali
    distance: number; // metri totali
    waypoints: any[]; // punti del percorso
}

export interface RouteOptions {
    avoidTolls: boolean;
    avoidHighways?: boolean;
}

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