// Estrae punti dal percorso in base a intervalli di tempo
export const sampleRoutePoints = (route: RouteData, intervalSeconds: number = 600) => {
    const sampled = [];
    const totalPoints = route.waypoints.length;
    const timePerPoint = route.duration / totalPoints;

    // Calcoliamo ogni quanti punti dell'array dobbiamo "saltare"
    // per trovarci a circa X minuti di distanza
    const step = Math.max(1, Math.floor(intervalSeconds / timePerPoint));

    for (let i = 0; i < totalPoints; i += step) {
        sampled.push({
            lng: route.waypoints[i][0],
            lat: route.waypoints[i][1],
            // Stima dell'orario di arrivo in quel punto
            estimatedTime: new Date(Date.now() + (i * timePerPoint * 1000))
        });
    }

    // Aggiungiamo sempre l'ultimo punto (la destinazione)
    const lastPoint = route.waypoints[totalPoints - 1];
    sampled.push({
        lng: lastPoint[0],
        lat: lastPoint[1],
        estimatedTime: new Date(Date.now() + route.duration * 1000)
    });

    return sampled;
};