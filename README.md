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

- **Place search:** `src/MainPage.jsx` builds an Overpass query for the selected category within 10 km of the current origin. It tries `overpass-api.de` first and falls back to `overpass.kumi.systems`. Results are sorted by straight-line distance, capped at 40, and duplicates with the same name or within 80 m are removed.
- **Map:** Leaflet renders OSM tiles, markers, popups and the route polyline. Clicking a marker or place card opens the Add to Itinerary modal.
- **Routing:** the route starts from the last itinerary stop, or from GPS / the selected city if the itinerary is empty. The app calls OSRM with `overview=full&geometries=geojson` and converts the returned distance and duration for display.
- **Fuel and fare:** for bike and car the estimate is `(distance / efficiency) * fuelPrice`. Efficiency defaults are 35 km/L for a bike and 12 km/L for a car. The fuel rate is editable because NOC does not provide a public live price API; the sidebar links to the official NOC petrol and diesel pages. Cycle costs 0, running shows time and kcal, and ride-hailing uses a base fare plus per-km rate (Pathao 60 + 35/km, inDrive 70 + 45/km).
- **Budget:** transport, accommodation and food/activities budgets are entered in NPR. Each stop adds its route cost and the user's estimated stay and food spending. The Journey Financial Report compares allocated and spent amounts by category.
- **Weather:** `src/components/WeatherWidget.jsx` requests current temperature and wind speed from Open-Meteo for the selected city.
- **Packing list:** local React state with add, tick and remove actions and a progress bar.
- **Auth and admin:** `C:\xampp\htdocs\backend\auth.php` handles signup, signin, logout and session checks. `admin_get_users.php` lists and removes users after verifying the Bearer token and admin role. Admin custom pins are stored in `localStorage` under `bca_admin_places` and are shown in the admin workspace.

## Known limitations

- The app estimates costs for planning; it is not a live navigation or booking service.
- Fuel prices must be entered manually from the NOC website.
- Weather is shown for the selected city, not for every stop.
- Saved places, journey reports and admin pins are stored only in the current browser.
- The saved journey list currently shows a count; there is no separate history screen yet.
