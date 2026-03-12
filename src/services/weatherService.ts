import axios from 'axios';

export interface WeatherCheckResult {
    lat: number;
    lng: number;
    estimatedTime: Date;
    precipitation: number; // mm di pioggia
}

export const checkRainForPoints = async (points: {lat: number, lng: number, estimatedTime: Date}[]): Promise<WeatherCheckResult[]> => {
    if (points.length === 0) return [];

    // Prepariamo i parametri per la chiamata batch
    const lats = points.map(p => p.lat).join(',');
    const lngs = points.map(p => p.lng).join(',');

    const url = `https://api.open-meteo.com/v1/forecast`;

    try {
        const response = await axios.get(url, {
            params: {
                latitude: lats,
                longitude: lngs,
                minutely_15: 'precipitation',
                timezone: 'auto'
            }
        });

        console.log('weather data', lats, lngs, response.data)

        // Se inviamo più punti, Open-Meteo restituisce un array di oggetti o un singolo oggetto
        const dataArray = Array.isArray(response.data) ? response.data : [response.data];

        return points.map((point, index) => {
            const weatherData = dataArray[index];
            const times = weatherData.minutely_15.time;
            const precipitations = weatherData.minutely_15.precipitation;

            // Troviamo l'indice della previsione più vicina al nostro orario stimato (estimatedTime)
            const targetISO = point.estimatedTime.toISOString().substring(0, 16); // Formato YYYY-MM-DDTHH:mm
            const timeIndex = times.findIndex((t: string) => t >= targetISO);

            // Se non trova un match futuro, usa il primo disponibile (indice 0)
            const finalIndex = timeIndex === -1 ? 0 : timeIndex;

            return {
                ...point,
                precipitation: precipitations[finalIndex]
            };
        });
    } catch (error) {
        console.error("Errore API Meteo:", error);
        return [];
    }
};