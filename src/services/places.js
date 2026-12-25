import { haversineKm, normalizePlaceText } from '../utils/geo';

// Overpass API place search (OpenStreetMap data).
// Tries the main server first, then a mirror, filters within 10 km,
// removes duplicates, sorts by Haversine distance and keeps the nearest 40.

export const SEARCH_RADIUS_KM = 10;
export const MAX_PLACE_RESULTS = 40;

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

function buildOverpassQuery(category, origin, radiusKm) {
  const radiusMeters = radiusKm * 1000;
  const tagQueries = category.tags
    .map((tag) => `nwr[${tag}](around:${radiusMeters},${origin[0]},${origin[1]});`)
    .join('');
  return `[out:json][timeout:20];(${tagQueries});out center tags;`;
}

function mapOverpassElements(elements, category, cityName, origin) {
  return elements
    .map((el) => ({
      id: `osm_${el.type}_${el.id}`,
      name: el.tags?.name || category.singular || category.label,
      address:
        el.tags?.['addr:full'] ||
        [el.tags?.['addr:housenumber'], el.tags?.['addr:street']]
          .filter(Boolean)
          .join(' ') ||
        `${cityName} Area`,
      lat: Number(el.lat ?? el.center?.lat),
      lng: Number(el.lon ?? el.center?.lon)
    }))
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
    .map((place) => ({
      ...place,
      distanceKm: haversineKm(origin[0], origin[1], place.lat, place.lng)
    }))
    .filter((place) => place.distanceKm <= SEARCH_RADIUS_KM);
}

function mergePlacesUnique(adminPlaces, realPlaces) {
  return [...adminPlaces, ...realPlaces].reduce((acc, place) => {
    const duplicate = acc.some((existing) => {
      const sameName =
        normalizePlaceText(existing.name) === normalizePlaceText(place.name) &&
        place.name &&
        existing.name;
      const nearSamePin =
        Number.isFinite(place.lat) &&
        Number.isFinite(existing.lat) &&
        haversineKm(existing.lat, existing.lng, place.lat, place.lng) < 0.08;
      return sameName || nearSamePin;
    });
    if (!duplicate) acc.push(place);
    return acc;
  }, []);
}

export async function searchNearbyPlaces({
  category,
  origin,
  cityName,
  customPlaces = [],
  signal
}) {
  const adminPlaces = customPlaces
    .filter((place) => place.category === category.id)
    .filter((place) => Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng)))
    .map((place) => ({
      ...place,
      distanceKm: haversineKm(origin[0], origin[1], Number(place.lat), Number(place.lng))
    }))
    .filter((place) => place.distanceKm <= SEARCH_RADIUS_KM);

  const overpassQuery = buildOverpassQuery(category, origin, SEARCH_RADIUS_KM);
  let realPlaces = [];
  let success = false;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(overpassQuery)}`, {
        signal,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) continue;

      const data = await response.json();
      if (Array.isArray(data?.elements)) {
        realPlaces = mapOverpassElements(data.elements, category, cityName, origin);
        success = true;
        break;
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      console.warn(`Overpass mirror offline: ${endpoint}`, err);
    }
  }

  if (!success) {
    throw new Error('Live place search services are temporarily unavailable.');
  }

  const merged = mergePlacesUnique(adminPlaces, realPlaces);
  merged.sort((a, b) => (a.distanceKm || 999) - (b.distanceKm || 999));
  return merged.slice(0, MAX_PLACE_RESULTS);
}
