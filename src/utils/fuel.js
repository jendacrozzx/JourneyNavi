// Nepal Oil Corporation (NOC) official website links.
// The app only redirects the user to these pages; it does not fetch live prices.
export const NOC_OFFICIAL_URLS = {
  petrol: 'https://www.noc.org.np/fuel-prices/petrol',
  diesel: 'https://www.noc.org.np/fuel-prices/diesel'
};

export const DEFAULT_FUEL_PRICE = 200;
export const DEFAULT_BIKE_EFFICIENCY = 35;
export const DEFAULT_CAR_EFFICIENCY = 12;

export const CYCLE_SPEED_KMH = 15;
export const RUNNING_MINUTES_PER_KM = 6;
export const RUNNING_KCAL_PER_KM = 65;

export const RIDE_SERVICES = {
  pathao: { label: 'Pathao', baseFare: 60, perKm: 35 },
  indrive: { label: 'inDrive', baseFare: 70, perKm: 45 }
};

export function getRideService(rideService) {
  return RIDE_SERVICES[rideService] || RIDE_SERVICES.pathao;
}

export function getDefaultEfficiency(vehicleType) {
  if (vehicleType === 'bike') return DEFAULT_BIKE_EFFICIENCY;
  if (vehicleType === 'car') return DEFAULT_CAR_EFFICIENCY;
  return 0;
}

export function calculateFuelCost(distKm, efficiencyKmPerL, fuelPricePerL) {
  const distance = Math.max(0, Number(distKm) || 0);
  const rawEfficiency = Number(efficiencyKmPerL);
  const efficiency = Number.isFinite(rawEfficiency)
    ? Math.min(1000, Math.max(1, rawEfficiency))
    : 1;
  const price = Math.max(0, Number(fuelPricePerL) || 0);

  return Math.round((distance / efficiency) * price);
}

export function calculateRideFare(distKm, rideService) {
  const service = getRideService(rideService);
  const distance = Math.max(0, Number(distKm) || 0);
  return Math.max(0, Math.round(service.baseFare + distance * service.perKm));
}

export function calculateTravelEstimate({
  vehicleType,
  distKm,
  baseDurationMins,
  fuelEfficiency,
  fuelPrice,
  fuelType,
  rideService
}) {
  const distance = Math.max(0, Number(distKm) || 0);
  let durationMins = Math.max(1, Number(baseDurationMins) || 1);
  let transitCost = 0;
  let transitLabel = '';
  let extraStats = null;

  if (vehicleType === 'bike' || vehicleType === 'car') {
    const vehicleLabel = vehicleType === 'bike' ? 'Personal Bike' : 'Personal Car';
    const cleanFuelType = String(fuelType || 'petrol').toUpperCase();
    transitCost = calculateFuelCost(distance, fuelEfficiency, fuelPrice);
    transitLabel = `${vehicleLabel} • ${cleanFuelType} @ Rs.${Number(fuelPrice || 0).toFixed(1)}/L`;
  } else if (vehicleType === 'running') {
    durationMins = Math.max(1, Math.round(distance * RUNNING_MINUTES_PER_KM));
    transitLabel = 'Walking / Running Route';
    extraStats = `~${Math.round(distance * RUNNING_KCAL_PER_KM)} kcal`;
  } else if (vehicleType === 'cycle') {
    durationMins = Math.max(1, Math.round((distance / CYCLE_SPEED_KMH) * 60));
    transitLabel = 'Bicycle • zero fuel cost';
  } else {
    const service = getRideService(rideService);
    transitCost = calculateRideFare(distance, rideService);
    transitLabel = `${service.label} • estimated fare`;
    extraStats = 'Fare estimate only; provider price may differ.';
  }

  return { transitCost, durationMins, transitLabel, extraStats };
}
