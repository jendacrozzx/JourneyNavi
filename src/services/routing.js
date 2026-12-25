// OSRM road routing.
// Returns road distance in km, estimated minutes and GeoJSON geometry
// converted from [longitude, latitude] to Leaflet's [latitude, longitude].

const ROUTE_SERVERS = {
  cycle: 'https://routing.openstreetmap.de/routed-bike',
  running: 'https://routing.openstreetmap.de/routed-foot'
};
const DEFAULT_ROUTE_SERVER = 'https://routing.openstreetmap.de/routed-car';

export function getRouteServer(vehicleType) {
  return ROUTE_SERVERS[vehicleType] || DEFAULT_ROUTE_SERVER;
}

export function buildRouteUrl(origin, destination, vehicleType) {
  const server = getRouteServer(vehicleType);
  // OSRM expects longitude,latitude pairs separated by ';'
  const coordinates = `${origin[1]},${origin[0]};${destination[1]},${destination[0]}`;
  return `${server}/route/v1/driving/${coordinates}?overview=full&geometries=geojson`;
}

export async function fetchRoadRoute({ origin, destination, vehicleType, signal }) {
  const url = buildRouteUrl(origin, destination, vehicleType);
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Routing service returned HTTP ${res.status}.`);

  const data = await res.json();
  if (!data.routes?.[0]) {
    throw new Error(data.message || 'No route was found between the selected locations.');
  }

  const route = data.routes[0];
  return {
    distanceKm: Number(route.distance || 0) / 1000,
    durationMin: Math.max(1, Math.round(Number(route.duration || 0) / 60)),
    geometry: route.geometry?.coordinates?.map(([lng, lat]) => [lat, lng]) || []
  };
}
