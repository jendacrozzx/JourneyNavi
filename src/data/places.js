// Cities and place categories used by the planner.

export const CITIES = {
  Kathmandu: { lat: 27.6966, lng: 85.3591, name: "Kathmandu" },
  Pokhara: { lat: 28.2096, lng: 83.9856, name: "Pokhara" },
  Chitwan: { lat: 27.6833, lng: 84.3333, name: "Chitwan" },
  Lumbini: { lat: 27.4840, lng: 83.2760, name: "Lumbini" }
};

export const CATEGORIES = [
  { id: 'lodging', label: 'Stays & Hotels', singular: 'Stay', icon: '🏨', tags: ['"tourism"="hotel"', '"tourism"="motel"', '"amenity"="hotel"'] },
  { id: 'gas', label: 'Gas Stations', singular: 'Gas Station', icon: '⛽', tags: ['"amenity"="fuel"', '"shop"="fuel"'] },
  { id: 'hospital', label: 'Hospitals', singular: 'Hospital', icon: '🏥', tags: ['"amenity"="hospital"', '"amenity"="clinic"'] },
  { id: 'supermarket', label: 'Supermarkets', singular: 'Supermarket', icon: '🛒', tags: ['"shop"="supermarket"', '"shop"="mall"'] },
  { id: 'cafe', label: 'Cafes', singular: 'Cafe', icon: '☕', tags: ['"amenity"="cafe"', '"amenity"="coffee_shop"'] },
  { id: 'restaurant', label: 'Restaurants', singular: 'Restaurant', icon: '🍽️', tags: ['"amenity"="restaurant"', '"amenity"="fast_food"'] }
];
