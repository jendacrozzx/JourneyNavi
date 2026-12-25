// Itinerary totals and saved journey report helpers.

export const MAX_SAVED_JOURNEYS = 20;

// stop.info.distance is like "12.4 km" and stop.info.duration is like "22 min".
export function parseStopMetric(value) {
  return Number.parseFloat(value) || 0;
}

export function calculateItineraryTotals(itinerary) {
  return itinerary.reduce(
    (acc, stop) => ({
      distanceKm: acc.distanceKm + parseStopMetric(stop.info?.distance),
      durationMin: acc.durationMin + parseStopMetric(stop.info?.duration)
    }),
    { distanceKm: 0, durationMin: 0 }
  );
}

// Keep only the latest 20 journey reports in localStorage.
export function appendJourneyReport(previousReports, journey) {
  const saved = Array.isArray(previousReports) ? previousReports : [];
  return [...saved, journey].slice(-MAX_SAVED_JOURNEYS);
}
