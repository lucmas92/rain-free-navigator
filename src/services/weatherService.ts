import axios from 'axios';
import type { WeatherCheckResult } from '../types';

export const checkRainForPoints = async (
  points: { lat: number; lng: number; estimatedTime: Date }[]
): Promise<WeatherCheckResult[]> => {
  if (points.length === 0) return [];

  const lats = points.map((p) => p.lat.toFixed(4)).join(',');
  const lngs = points.map((p) => p.lng.toFixed(4)).join(',');

  const url = `https://api.open-meteo.com/v1/forecast`;

  try {
    const response = await axios.get(url, {
      params: {
        latitude: lats,
        longitude: lngs,
        minutely_15: 'precipitation',
        timezone: 'auto',
        forecast_days: 1,
      },
    });

    let dataArray = response.data;
    if (!Array.isArray(dataArray)) {
      dataArray = [dataArray];
    }

    return points.map((point, index) => {
      const weatherData = dataArray[index];

      if (!weatherData || !weatherData.minutely_15) {
        return {
          ...point,
          precipitation: 0,
        };
      }

      const times = weatherData.minutely_15.time; // Array of ISO strings (YYYY-MM-DDTHH:mm)
      const precipitations = weatherData.minutely_15.precipitation; // Array of numbers

      const targetTimeMs = point.estimatedTime.getTime();

      let closestIndex = 0;
      let minDiff = Infinity;

      for (let i = 0; i < times.length; i++) {
        const forecastTime = new Date(times[i]).getTime();
        const diff = Math.abs(forecastTime - targetTimeMs);

        if (diff < minDiff) {
          minDiff = diff;
          closestIndex = i;
        }
      }

      return {
        ...point,
        precipitation: precipitations[closestIndex] || 0,
      };
    });
  } catch (error) {
    console.error('Weather API Error:', error);
    // Fallback: Return points assuming no rain so app continues to function
    return points.map((p) => ({ ...p, precipitation: 0 }));
  }
};
