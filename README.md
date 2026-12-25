# JourneyNavi

BCA 4th semester project by Narith Sehgal (41002223), Prime College.

JourneyNavi is a trip planning web app for Nepal. It brings nearby place search, road routes, fuel and ride-fare estimates, a trip budget, current weather and a packing list into one workspace.

## What it uses

- React 19 + Vite for the frontend
- Leaflet and React-Leaflet with OpenStreetMap tiles for the map
- Overpass API for nearby places (hotels, fuel stations, hospitals, supermarkets, cafes, restaurants)
- OSRM routing server at routing.openstreetmap.de for road routes, distance and travel time
- Open-Meteo for current temperature and wind speed
- PHP and MySQL (XAMPP) for user accounts, admin login and sessions
- Browser localStorage for saved places, saved journey reports and admin map pins

## Run locally

1. Start Apache and MySQL in XAMPP.
2. Import `journeynavi_setup.sql` in phpMyAdmin. The backend PHP files are in `C:\xampp\htdocs\backend`.
3. Install frontend packages and start Vite:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

For a production build:

```bash
npm run build
npm run preview
```

## Demo accounts

A normal account can be created from the Sign In modal. Registration expects a Gmail address, a name with letters only, and a password of at least 6 characters with one uppercase letter. Passwords are stored as bcrypt hashes.

The local demo admin account is:

- Email: `admin@gmail.com`
- Password: `admin123`
- Role: `admin`

The admin account is seeded in MySQL, not hardcoded in the frontend. You can create another admin from phpMyAdmin with:

```sql
UPDATE journeynavi_db.users SET role = 'admin' WHERE email = 'your-email@gmail.com';
```

## How the main parts work

- **Place search:** `src/services/places.js` builds the Overpass query for the selected category within 10 km of the current origin (`around:10000`). It tries `overpass-api.de` first and falls back to `overpass.kumi.systems`. Results are sorted by Haversine distance, capped at 40, and duplicates with the same name or within 80 m are removed. `MainPage.jsx` only controls loading, errors and state.
- **Map:** `src/components/JourneyMap.jsx` contains all Leaflet code: `MapContainer`, `TileLayer`, `Marker`, `Popup`, `Polyline`, `ZoomControl` and the custom `useMap` controllers. Clicking a marker or place card opens the Add to Itinerary modal.
- **Routing:** `src/services/routing.js` sends the OSRM request with `overview=full&geometries=geojson`, converts meters to km and seconds to minutes, and reverses GeoJSON `[lng, lat]` to Leaflet `[lat, lng]`. The route starts from the last itinerary stop, or from GPS / the selected city if the itinerary is empty.
- **Fuel and fare:** formulas live in `src/utils/fuel.js` (`calculateFuelCost`, `calculateRideFare`, `calculateTravelEstimate`), and the editable rate UI is `src/components/FuelPricePanel.jsx`. For bike and car the estimate is `(distance / efficiency) * fuelPrice`. Efficiency defaults are 35 km/L for a bike and 12 km/L for a car. The fuel rate is editable because NOC does not provide a public live price API; the sidebar links to the official NOC petrol and diesel pages. Cycle costs 0, running shows time and kcal, and ride-hailing uses a base fare plus per-km rate (Pathao 60 + 35/km, inDrive 70 + 45/km).
- **Budget:** `src/utils/budget.js` holds default budgets (10,000 / 30,000 / 20,000 NPR), `calculateTotalBudget()`, `calculateTotalSpent()` and `calculateBalance()`. `src/components/BudgetReport.jsx` renders the Journey Financial Report comparing allocated and spent amounts by category.
- **Shared helpers:** `src/utils/geo.js` has `haversineKm()`, coordinate validation and Google Maps link parsing. `src/utils/storage.js` wraps `localStorage` with safe get/set and user storage key helpers. `src/utils/journey.js` calculates itinerary totals and keeps the latest 20 saved reports. `src/data/places.js` stores the city coordinates and the six place categories.
- **Weather:** `src/components/WeatherWidget.jsx` requests current temperature and wind speed from Open-Meteo for the selected city.
- **Packing list:** local React state with add, tick and remove actions and a progress bar.
- **Auth and admin:** `C:\xampp\htdocs\backend\auth.php` handles signup, signin, logout and session checks. `admin_get_users.php` lists and removes users after verifying the Bearer token and admin role. Admin custom pins are stored in `localStorage` under `bca_admin_places` and are shown in the admin workspace.

## Project structure

- `src/main.jsx` ? React entry point.
- `src/App.jsx` ? screen routing, auth state and role handling.
- `src/MainPage.jsx` ? main planner screen; connects state, components and services.
- `src/services/places.js` ? Overpass place search, 10 km filter, duplicate removal, sorting and cap of 40.
- `src/services/routing.js` ? OSRM road route request and unit/coordinate conversion.
- `src/utils/geo.js` ? Haversine distance, number clamping, text normalization and Google Maps coordinate parsing.
- `src/utils/fuel.js` ? bike/car fuel cost, Pathao/inDrive fares, cycle and running estimates.
- `src/utils/budget.js` ? budget defaults, totals, balances and category fields.
- `src/utils/journey.js` ? itinerary total distance/time and saved report cap.
- `src/utils/storage.js` ? safe localStorage helpers and per-user storage keys.
- `src/data/places.js` ? city coordinates and six place categories.
- `src/components/JourneyMap.jsx` ? Leaflet map, markers, popups, route polyline and map controllers.
- `src/components/FuelPricePanel.jsx` ? fuel type/rate UI and official NOC links.
- `src/components/BudgetReport.jsx` ? financial report modal content.
- `src/components/WeatherWidget.jsx` ? Open-Meteo current weather card.
- `src/components/PackingList.jsx` ? local packing checklist.
- `src/LandingPage.jsx`, `Signin.jsx`, `Signup.jsx`, `AdminLoginModal.jsx`, `AdminDashboard.jsx` ? landing, auth and admin screens.

## Known limitations

- The app estimates costs for planning; it is not a live navigation or booking service.
- Fuel prices must be entered manually from the NOC website.
- Weather is shown for the selected city, not for every stop.
- Saved places, journey reports and admin pins are stored only in the current browser.
- The saved journey list currently shows a count; there is no separate history screen yet.
