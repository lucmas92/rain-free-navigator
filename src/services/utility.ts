import {checkRainForPoints} from "./weatherService.ts";
import type {RouteData} from "../types";

// Helper function: Convert degrees to radians
function deg2rad(deg: number): number {
    return deg * (Math.PI / 180);
}

// Helper function: Calculate distance between two coordinates in meters (Haversine formula)
function getDistanceFromLatLonInM(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c; // Distance in km
    return d * 1000; // Distance in meters
}

/**
 * Samples points along a route based on a time interval.
 * Instead of just picking every Nth point, it calculates distance to approximate time.
 * @param route The route data containing geometry and duration
 * @param intervalSeconds The desired time interval between samples (e.g. 900s for 15 mins)
 */
export const sampleRoutePoints = (route: RouteData, intervalSeconds: number = 600) => {
    // If route data is invalid, return empty array
    if (!route || !route.waypoints || route.waypoints.length < 2) {
        return [];
    }
    
    const waypoints = route.waypoints; // Array of [lng, lat]
    const totalPoints = waypoints.length;
    
    // Calculate average speed (m/s)
    // If distance or duration is 0, default to a safe value to avoid division by zero
    const safeDuration = route.duration > 0 ? route.duration : 1;
    const avgSpeed = route.distance / safeDuration;
    
    // Determine the distance step for sampling
    const distanceStep = avgSpeed * intervalSeconds;

    const sampled = [];
    let accumulatedDistance = 0;
    let nextSampleDistance = distanceStep;

    // Add start point (first waypoint)
    sampled.push({
        lng: waypoints[0][0],
        lat: waypoints[0][1],
        estimatedTime: new Date()
    });

    for (let i = 1; i < totalPoints; i++) {
        const prev = waypoints[i - 1];
        const curr = waypoints[i];

        // Calculate segment distance
        const segmentDist = getDistanceFromLatLonInM(prev[1], prev[0], curr[1], curr[0]);
        accumulatedDistance += segmentDist;

        // If we've reached or passed the target distance for the next sample
        if (accumulatedDistance >= nextSampleDistance) {
            // Estimate time based on proportion of total distance covered
            const progressRatio = accumulatedDistance / route.distance;
            const timeOffsetSeconds = progressRatio * route.duration;
            
            sampled.push({
                lng: curr[0],
                lat: curr[1],
                estimatedTime: new Date(Date.now() + (timeOffsetSeconds * 1000))
            });

            // Set the target for the next sample
            nextSampleDistance += distanceStep;
        }
    }

    // Always ensure the destination is included as the last point
    const lastPoint = waypoints[totalPoints - 1];
    const lastSample = sampled[sampled.length - 1];

    // Check if the last sampled point is distinct enough from the destination
    // If they are identical or very close, don't add duplicate
    if (lastSample.lat !== lastPoint[1] || lastSample.lng !== lastPoint[0]) {
        sampled.push({
            lng: lastPoint[0],
            lat: lastPoint[1],
            estimatedTime: new Date(Date.now() + route.duration * 1000)
        });
    }

    return sampled;
};

// Funzione per calcolare il "punteggio pioggia" di un percorso
export const getRainScore = async (route: RouteData) => {
    // Check points every 10 minutes (600 seconds)
    // Using a slightly more granular check (10 mins) helps catch smaller rain cells
    const points = sampleRoutePoints(route, 600); 
    
    // API Call
    const weatherResults = await checkRainForPoints(points);

    // Sum expected precipitation (mm)
    const totalRain = weatherResults.reduce((acc, p) => acc + p.precipitation, 0);
    
    return { 
        route, 
        totalRain, 
        weatherResults 
    };
};