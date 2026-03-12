export interface Location {
    lat: number;
    lng: number;
    name?: string;
}

export interface RouteData {
    geometry: any; // GeoJSON LineString
    duration: number; // secondi totali
    distance: number; // metri totali
    waypoints: any[]; // punti del percorso
}

export interface WeatherCheckResult {
    lat: number;
    lng: number;
    estimatedTime: Date;
    precipitation: number; // mm di pioggia
}

export interface RouteOptions {
    avoidTolls: boolean;
    avoidHighways?: boolean;
}