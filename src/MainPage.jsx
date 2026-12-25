import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import './App.css';

// Components
import WeatherWidget from './components/WeatherWidget';
import { PackingList } from './components/PackingList';
import FuelPricePanel from './components/FuelPricePanel';
import JourneyMap from './components/JourneyMap';
import BudgetReport from './components/BudgetReport';

// Data and helpers
import { CITIES, CATEGORIES } from './data/places';
import { clampNumber, normalizePlaceText, parseGoogleMapsInput } from './utils/geo';
import { safeStorageGet, safeStorageSet, getUserStorageKey } from './utils/storage';
import {
  DEFAULT_BUDGETS,
  BUDGET_FIELDS,
  calculateTotalBudget,
  calculateTotalSpent,
  calculateTotalEstimatedCost
} from './utils/budget';
import { calculateItineraryTotals, appendJourneyReport } from './utils/journey';
import {
  DEFAULT_BIKE_EFFICIENCY,
  DEFAULT_FUEL_PRICE,
  calculateTravelEstimate,
  getDefaultEfficiency
} from './utils/fuel';

// Services (external APIs)
import { searchNearbyPlaces } from './services/places';
import { fetchRoadRoute } from './services/routing';


function MainPageContent({ 
  initialRole = 'user', 
  onBackToLanding, 
  onOpenAdminModal, 
  onOpenAdminDashboard,
  onOpenAuthModal, 
  currentUser, 
  onLogout 
}) {
  const userRole = currentUser?.role === 'admin' && initialRole === 'admin' ? 'admin' : 'user';
  const [selectedCity, setSelectedCity] = useState('Kathmandu');
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]);
  
  const [places, setPlaces] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [apiError, setApiError] = useState(null); 

  const [mapCenter, setMapCenter] = useState([CITIES.Kathmandu.lat, CITIES.Kathmandu.lng]);
  const [mapZoom, setMapZoom] = useState(13);
  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState('Use Current GPS');
  
  // High Budget Allocation State (Increased Upper Limits)
  const [budgets, setBudgets] = useState({ ...DEFAULT_BUDGETS });
  
  // Fuel Rate State (user-editable; official NOC site link provided for checking latest rates)
  const [fuelType, setFuelType] = useState('petrol'); // 'petrol' | 'diesel'
  const [fuelPrice, setFuelPrice] = useState(DEFAULT_FUEL_PRICE);
  const [vehicleType, setVehicleType] = useState('bike');
  const [rideService, setRideService] = useState('pathao');
  const [fuelEfficiency, setFuelEfficiency] = useState(DEFAULT_BIKE_EFFICIENCY);

  // Multi-Stop Itinerary State
  const [itinerary, setItinerary] = useState([]);
  const [stopSpend, setStopSpend] = useState({ accommodation: 0, foodAndActivities: 0 });
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);

  const [showTransitModal, setShowTransitModal] = useState(false);
  const [selectedPlaceForTransit, setSelectedPlaceForTransit] = useState(null);
  
  // Admin Add Custom Place Modal & State
  const [showAdminPlaceModal, setShowAdminPlaceModal] = useState(false);
  const [adminFormError, setAdminFormError] = useState('');
  const [adminNewPlace, setAdminNewPlace] = useState({
    name: '',
    address: '',
    category: CATEGORIES[0].id,
    lat: '',
    lng: '',
    googleMapsUrl: ''
  });

  const [routeError, setRouteError] = useState('');
  const [isRouting, setIsRouting] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const placeSearchAbortRef = useRef(null);
  const routeAbortRef = useRef(null);
  const [savedJourneyCount, setSavedJourneyCount] = useState(0);

  const [customPlaces, setCustomPlaces] = useState(() => {
    const saved = safeStorageGet('bca_admin_places', []);
    return Array.isArray(saved) ? saved : [];
  });

  const [savedPlaces, setSavedPlaces] = useState([]);
  const [viewingSaved, setViewingSaved] = useState(false);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      placeSearchAbortRef.current?.abort();
      routeAbortRef.current?.abort();
    };
  }, []);

  const totalBudget = useMemo(() => calculateTotalBudget(budgets), [budgets]);

  // Calculate Running Costs
  const totalSpent = useMemo(() => calculateTotalSpent(itinerary), [itinerary]);

  const listToRender = useMemo(() => {
    const source = viewingSaved ? savedPlaces : places;
    return source.filter((place) => {
      const lat = Number(place?.lat);
      const lng = Number(place?.lng);
      return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    });
  }, [viewingSaved, savedPlaces, places]);

  const adminMapOnlyPlaces = useMemo(() => {
    if (userRole !== 'admin') return [];
    const renderedIds = new Set(listToRender.map((place) => place.id));
    return customPlaces.filter(
      (place) =>
        Number.isFinite(Number(place.lat)) &&
        Number.isFinite(Number(place.lng)) &&
        !renderedIds.has(place.id)
    );
  }, [userRole, customPlaces, listToRender]);

  useEffect(() => {
    safeStorageSet('bca_admin_places', customPlaces);
  }, [customPlaces]);

  useEffect(() => {
    if (currentUser) {
      const userKey = getUserStorageKey('journey_saved', currentUser);
      const saved = safeStorageGet(userKey, []);
      setSavedPlaces(Array.isArray(saved) ? saved : []);
    } else {
      setSavedPlaces([]);
      setViewingSaved(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      const userKey = getUserStorageKey('journey_saved', currentUser);
      safeStorageSet(userKey, savedPlaces);
      const journeyKey = getUserStorageKey('journey_journeys', currentUser);
      const storedJourneys = safeStorageGet(journeyKey, []);
      setSavedJourneyCount(Array.isArray(storedJourneys) ? storedJourneys.length : 0);
    } else {
      setSavedJourneyCount(0);
    }
  }, [savedPlaces, currentUser]);

  const handleToggleSavePlace = useCallback((place, e) => {
    if (e) e.stopPropagation(); 
    if (!currentUser) return onOpenAuthModal();
    setSavedPlaces(prev => {
      const isSaved = prev.some(p => p.id === place.id);
      return isSaved ? prev.filter(p => p.id !== place.id) : [...prev, place];
    });
  }, [currentUser, onOpenAuthModal]);

  const resetSearchState = useCallback(() => {
    setHasSearched(false);
    setPlaces([]);
    setViewingSaved(false);
    setApiError(null);
  }, []);

  const fetchPlaces = async () => {
    if (isSearching) return;
    placeSearchAbortRef.current?.abort();
    const searchController = new AbortController();
    placeSearchAbortRef.current = searchController;
    setIsSearching(true);
    resetSearchState();
    setHasSearched(true);
    setApiError(null);

    const origin = userLocation || [CITIES[selectedCity].lat, CITIES[selectedCity].lng];
    setMapCenter(origin);

    try {
      const mergedPlaces = await searchNearbyPlaces({
        category: activeCategory,
        origin,
        cityName: selectedCity,
        customPlaces,
        signal: searchController.signal
      });
      setPlaces(mergedPlaces);

      if (mergedPlaces.length === 0) {
        setApiError(`No ${activeCategory.label.toLowerCase()} found within 10 km of ${selectedCity}.`);
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      console.error('Place Search Error:', err);
      setApiError(err?.message || 'Unable to load live places right now.');
      setPlaces([]);
    } finally {
      if (placeSearchAbortRef.current === searchController) {
        placeSearchAbortRef.current = null;
        setIsSearching(false);
      }
    }
  };

  const handleSelectPlace = useCallback((place) => {
    setRouteError('');
    setSelectedPlaceForTransit(place);
    setStopSpend({ accommodation: 0, foodAndActivities: 0 });
    setShowTransitModal(true);
  }, []);

  const handleAddAdminCustomPlace = () => {
    setAdminFormError('');

    let lat = Number.parseFloat(adminNewPlace.lat);
    let lng = Number.parseFloat(adminNewPlace.lng);

    if (adminNewPlace.googleMapsUrl) {
      const parsed = parseGoogleMapsInput(adminNewPlace.googleMapsUrl);
      if (parsed) {
        lat = parsed.lat;
        lng = parsed.lng;
      }
    }

    const trimmedName = adminNewPlace.name.trim();

    if (!trimmedName) {
      setAdminFormError('Place name is required.');
      return;
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setAdminFormError('Enter valid latitude and longitude, or paste a valid Google Maps link.');
      return;
    }

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setAdminFormError('Coordinates are outside the valid latitude/longitude range.');
      return;
    }

    const isDuplicate = customPlaces.some((place) => {
      const sameName = normalizePlaceText(place.name) === normalizePlaceText(trimmedName);
      const closePin =
        Number.isFinite(Number(place.lat)) &&
        Number.isFinite(Number(place.lng)) &&
        Math.abs(Number(place.lat) - lat) < 0.0005 &&
        Math.abs(Number(place.lng) - lng) < 0.0005;
      return sameName || closePin;
    });

    if (isDuplicate) {
      setAdminFormError('A custom place with the same name or nearly identical coordinates already exists.');
      return;
    }

    const newPlace = {
      id: `custom_admin_${Date.now()}`,
      name: trimmedName,
      address: adminNewPlace.address.trim() || `${selectedCity} Area`,
      category: adminNewPlace.category,
      lat,
      lng,
      googleMapsUrl: /^https?:\/\//i.test(adminNewPlace.googleMapsUrl.trim()) ? adminNewPlace.googleMapsUrl.trim() : '',
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    setCustomPlaces((prev) => [...prev, newPlace]);
    setShowAdminPlaceModal(false);
    setAdminFormError('');
    setAdminNewPlace({
      name: '',
      address: '',
      category: CATEGORIES[0].id,
      lat: '',
      lng: '',
      googleMapsUrl: ''
    });

    setMapCenter([lat, lng]);
    setMapZoom(15);
    notify(`"${newPlace.name}" was added to the admin map.`, 'success');
  };

  const handleDeleteAdminCustomPlace = (placeId) => {
    const place = customPlaces.find((item) => item.id === placeId);
    if (!place) return;
    if (typeof window !== 'undefined' && !window.confirm(`Delete "${place.name}" from admin locations?`)) return;
    setCustomPlaces((prev) => prev.filter((place) => place.id !== placeId));
    setPlaces((prev) => prev.filter((place) => place.id !== placeId));
    setSavedPlaces((prev) => prev.filter((place) => place.id !== placeId));
    notify('Custom place removed.', 'success');
  };

  const handleConfirmTransitRoute = async () => {
    if (!selectedPlaceForTransit || isRouting) return;

    routeAbortRef.current?.abort();
    const routeController = new AbortController();
    routeAbortRef.current = routeController;
    const place = selectedPlaceForTransit;
    setRouteError('');
    setIsRouting(true);

    const lastStop = itinerary.length > 0 ? itinerary[itinerary.length - 1].place : null;
    const origin = lastStop ? [Number(lastStop.lat), Number(lastStop.lng)] : (userLocation || [CITIES[selectedCity].lat, CITIES[selectedCity].lng]);
    const destination = [Number(place.lat), Number(place.lng)];
    if (!origin.every(Number.isFinite) || !destination.every(Number.isFinite)) {
      setRouteError('This place has invalid coordinates, so a route cannot be calculated.');
      setIsRouting(false);
      return;
    }

    setShowTransitModal(false);
    setMapCenter(destination);
    setMapZoom(15);

    try {
      const {
        distanceKm: distKm,
        durationMin: baseDurationMins,
        geometry: routeGeometry
      } = await fetchRoadRoute({
        origin,
        destination,
        vehicleType,
        signal: routeController.signal
      });
      const { transitCost, durationMins, transitLabel, extraStats } = calculateTravelEstimate({
        vehicleType,
        distKm,
        baseDurationMins,
        fuelEfficiency,
        fuelPrice,
        fuelType,
        rideService
      });

      setItinerary((prev) => [...prev, {
        id: `stop_${Date.now()}`,
        place,
        geometry: routeGeometry,
        spend: { accommodation: clampNumber(stopSpend.accommodation), foodAndActivities: clampNumber(stopSpend.foodAndActivities) },
        info: { distance: `${distKm.toFixed(1)} km`, duration: `${durationMins} min`, travelMode: transitLabel, transitCost, extraStats, fuelPrice: vehicleType === 'bike' || vehicleType === 'car' ? Number(fuelPrice) : 0 }
      }]);
      notify(`${place.name} added to your journey.`, 'success');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      console.error('OSRM Route Error:', err);
      setRouteError(err?.message || 'Unable to calculate this route right now.');
      notify('Route calculation failed.', 'warning');
      setShowTransitModal(true);
    } finally {
      if (routeAbortRef.current === routeController) {
        routeAbortRef.current = null;
        setIsRouting(false);
      }
    }
  };

  const removeItineraryStop = (index) => {
    setItinerary((prev) => prev.filter((_, i) => i !== index));
  };

  const {
    distanceKm: itineraryDistanceKm,
    durationMin: itineraryDurationMin
  } = useMemo(() => calculateItineraryTotals(itinerary), [itinerary]);

  const handleFinalizeJourney = () => {
    const userKey = currentUser?.email || currentUser?.id;
    if (!userKey) {
      notify('Sign in to save a journey report.', 'warning');
      return;
    }
    const journeyKey = getUserStorageKey('journey_journeys', currentUser);
    const previous = safeStorageGet(journeyKey, []);
    const saved = Array.isArray(previous) ? previous : [];
    const journey = {
      id: `journey_${Date.now()}`,
      createdAt: new Date().toISOString(),
      city: selectedCity,
      totalBudget,
      totalSpent: calculateTotalEstimatedCost(totalSpent),
      totalDistanceKm: Number(itineraryDistanceKm.toFixed(1)),
      totalDurationMin: itineraryDurationMin,
      itinerary
    };
    const next = appendJourneyReport(saved, journey);
    safeStorageSet(journeyKey, next);
    setSavedJourneyCount(next.length);
    setShowFinalizeModal(false);
    notify('Journey report saved successfully.', 'success');
  };

  return (
    <div className="dashboard-container">
      <header className="app-header">
        <div className="brand-container" onClick={onBackToLanding} style={{ cursor: 'pointer' }}>
          <span className="brand-dot"></span>
          <h1>JourneyNavi</h1>
          <span className="badge-pro">BCA IV</span>
        </div>
        
        <div className="header-meta">
          <button className="nav-ghost-btn" onClick={onBackToLanding}>
            {userRole === 'admin' ? 'Admin Dashboard' : 'Home'}
          </button>
          
          {currentUser && userRole !== 'admin' && (
            <button 
              className={`nav-ghost-btn ${viewingSaved ? 'active' : ''}`} 
              onClick={() => { setViewingSaved(!viewingSaved); setHasSearched(true); }}
              style={{ fontWeight: viewingSaved ? 'bold' : 'normal', color: viewingSaved ? '#2563eb' : 'inherit' }}
            >
              ★ Saved ({savedPlaces.length})
            </button>
          )}

          {userRole === 'admin' ? (
            <div className="admin-status-pill">
              <span className="pulsing-dot"></span>
              <span>Admin Mode</span>
              <button 
                className="inline-exit-btn" 
                style={{ background: '#2563eb', color: '#fff', padding: '3px 8px', borderRadius: '4px', border: 'none', marginLeft: '6px', cursor: 'pointer' }}
                onClick={() => { setAdminFormError(''); setShowAdminPlaceModal(true); }}
              >
                ➕ Add Place
              </button>
              {onOpenAdminDashboard && (
                <button className="inline-exit-btn" onClick={onOpenAdminDashboard}>Dashboard</button>
              )}
              <button className="inline-exit-btn" onClick={onLogout}>Log Out</button>
            </div>
          ) : currentUser ? (
            <div className="admin-status-pill" style={{ background: '#f1f5f9', borderColor: '#cbd5e1', color: '#334155' }}>
              <span>👤 {currentUser.name || currentUser.email || 'User'}</span>
              <button className="inline-exit-btn" onClick={onLogout}>Log Out</button>
            </div>
          ) : (
            <>
              <button className="nav-ghost-btn" onClick={onOpenAuthModal}>Sign In / Up</button>
              <button className="admin-access-btn" onClick={onOpenAdminModal}>🛡️ Admin</button>
            </>
          )}
        </div>
      </header>

      <main className="main-content">
        <aside className="sidebar">
          <div className="sidebar-scroll-content">
            
            <div className="sidebar-title-block">
              <h2>{userRole === 'admin' ? 'Admin Control Panel' : 'Route Planner'}</h2>
              <p>Configure your entire trip budget and select destinations</p>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <WeatherWidget 
                latitude={CITIES[selectedCity].lat} 
                longitude={CITIES[selectedCity].lng} 
                locationName={CITIES[selectedCity].name} 
              />
            </div>

            {/* 1. ALLOCATE TRIP CAPITAL (INCR. LIMITS + DIRECT CUSTOM INPUTS) */}
            <div className="control-card">
              <label style={{fontWeight: 'bold', marginBottom: '15px', display: 'block', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px'}}>
                1. Allocate Trip Capital (NPR)
              </label>
              
              {BUDGET_FIELDS.map(cat => (
                <div style={{marginBottom: '16px'}} key={cat.key}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px'}}>
                    <span className="micro-label">{cat.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Rs.</span>
                      <input 
                        type="number" 
                        value={budgets[cat.key]} 
                        min="0"
                        onChange={(e) => setBudgets(prev => ({ ...prev, [cat.key]: Math.max(0, clampNumber(e.target.value)) }))}
                        style={{ width: '90px', padding: '3px 6px', fontWeight: 'bold', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'right' }}
                      />
                    </div>
                  </div>
                  <input type="range" className="editorial-slider" 
                    min={0} 
                    max={cat.max} 
                    step={cat.step} 
                    value={budgets[cat.key]} 
                    onChange={(e) => setBudgets(prev => ({ ...prev, [cat.key]: Number(e.target.value) }))} 
                  />
                </div>
              ))}

              <div className="budget-top-row" style={{background: '#f8fafc', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <strong style={{color: '#334155'}}>Total Trip Budget:</strong>
                <span className="budget-numeric" style={{color: '#059669', fontSize: '1.1rem', fontWeight: 'bold'}}>
                  Rs. {totalBudget.toLocaleString()}
                </span>
              </div>
            </div>

            {/* 2. FUEL RATE & OFFICIAL NOC WEBSITE LINK */}
            <FuelPricePanel
              fuelType={fuelType}
              fuelPrice={fuelPrice}
              onFuelTypeChange={setFuelType}
              onFuelPriceChange={setFuelPrice}
            />

            <div className="control-card">
              <label>3. Starting Location</label>
              <div className="origin-row">
                <button className="gps-sync-btn" onClick={() => {
                  if (!navigator.geolocation) return alert('Geolocation not supported.');
                  setLocationStatus('Locating...');
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      const coords = [pos.coords.latitude, pos.coords.longitude];
                      setUserLocation(coords); setMapCenter(coords); setMapZoom(14); setLocationStatus('GPS Active');
                    },
                    () => setLocationStatus('Permission Denied')
                  );
                }}>📍 {locationStatus}</button>
                <select value={selectedCity} onChange={(e) => {
                  setSelectedCity(e.target.value); setUserLocation(null); setLocationStatus('Use Current GPS');
                  setMapCenter([CITIES[e.target.value].lat, CITIES[e.target.value].lng]); setMapZoom(13); resetSearchState(); setItinerary([]);
                }} className="editorial-select">
                  {Object.keys(CITIES).map(city => <option key={city} value={city}>{CITIES[city].name}</option>)}
                </select>
              </div>
            </div>

            {!viewingSaved && (
              <div className="control-card">
                <label>4. Select Category</label>
                <div className="taxonomy-grid">
                  {CATEGORIES.map(cat => (
                    <div key={cat.id} className={`taxonomy-chip ${activeCategory.id === cat.id ? 'active' : ''}`} 
                      onClick={() => { setActiveCategory(cat); resetSearchState(); }}>
                      <span>{cat.icon}</span><span>{cat.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {userRole === 'admin' && (
              <div className="control-card" style={{ borderColor: '#bfdbfe', background: '#eff6ff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ color: '#1e40af', fontWeight: 'bold', margin: 0, display: 'block' }}>Admin Locations</label>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{customPlaces.length} custom map pin{customPlaces.length === 1 ? '' : 's'}</span>
                  </div>
                  <button
                    type="button"
                    className="admin-submit-btn"
                    style={{ background: '#2563eb', color: '#fff', padding: '7px 10px' }}
                    onClick={() => {
                      setAdminFormError('');
                      setShowAdminPlaceModal(true);
                    }}
                  >
                    + Add
                  </button>
                </div>

                {customPlaces.length === 0 ? (
                  <div style={{ padding: '10px', background: '#fff', borderRadius: '6px', border: '1px dashed #bfdbfe', fontSize: '0.78rem', color: '#64748b' }}>
                    No custom locations yet. Add one and it will be saved locally for this browser.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '220px', overflowY: 'auto' }}>
                    {customPlaces.map((place) => (
                      <div key={place.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', border: '1px solid #dbeafe', borderRadius: '6px', padding: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setMapCenter([place.lat, place.lng]);
                            setMapZoom(16);
                          }}
                          style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                          title="Focus map on this location"
                        >
                          <strong style={{ display: 'block', fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{place.name}</strong>
                          <span style={{ display: 'block', fontSize: '0.7rem', color: '#64748b' }}>{place.address}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAdminCustomPlace(place.id)}
                          style={{ border: 'none', background: '#fef2f2', color: '#b91c1c', borderRadius: '5px', cursor: 'pointer', padding: '5px 8px' }}
                          title="Delete custom location"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ marginBottom: '20px' }}>
               <PackingList />
            </div>

            {itinerary.length > 0 && (
              <div className="control-card" style={{ background: '#f8fafc', borderColor: '#93c5fd' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <label style={{ color: '#1e40af', margin: 0 }}>Your Itinerary ({itinerary.length} Stops)</label>
                  <button type="button" onClick={() => { if (typeof window === 'undefined' || window.confirm('Clear all itinerary stops?')) setItinerary([]); }} style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', fontSize: '0.75rem' }}>Clear all</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px', marginTop: '10px', marginBottom: '8px' }}>
                  <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '7px' }}><span className="micro-label">Distance</span><strong style={{ display: 'block' }}>{itineraryDistanceKm.toFixed(1)} km</strong></div>
                  <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '7px' }}><span className="micro-label">Travel time</span><strong style={{ display: 'block' }}>{itineraryDurationMin} min</strong></div>
                  <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '5px', padding: '7px' }}><span className="micro-label">Saved reports</span><strong style={{ display: 'block' }}>{savedJourneyCount}</strong></div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {itinerary.map((stop, i) => (
                    <div key={stop.id} style={{ background: '#fff', padding: '8px', borderRadius: '4px', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                        <span>{i + 1}. {stop.place.name}</span>
                        <button onClick={() => removeItineraryStop(i)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>×</button>
                      </div>
                      <div style={{ color: '#64748b', marginTop: '4px' }}>
                        Drive: {stop.info.transitCost} Rs | Stay: {stop.spend.accommodation} Rs | Food: {stop.spend.foodAndActivities} Rs
                      </div>
                    </div>
                  ))}
                </div>
                <button 
                  className="admin-submit-btn" 
                  style={{ width: '100%', marginTop: '15px', background: '#10b981', color: 'white' }} 
                  onClick={() => setShowFinalizeModal(true)}
                >
                  Review & Save Journey ➔
                </button>
              </div>
            )}

            {hasSearched && (
              <div className="places-stack">
                <span className="micro-label">
                  {viewingSaved ? `Your Saved Places (${savedPlaces.length})` : `Results (${places.length}) - Add to Itinerary`}
                </span>
                
                {apiError && !viewingSaved && (
                   <div style={{ padding: '10px', color: '#b91c1c', background: '#fef2f2', borderRadius: '6px', fontSize: '0.85rem', marginBottom: '10px' }}>
                     ⚠️ {apiError}
                   </div>
                )}

                {listToRender.map((place) => {
                  const isSaved = savedPlaces.some(p => p.id === place.id);
                  return (
                    <div key={place.id} className="place-node-card" onClick={() => handleSelectPlace(place)} style={{ position: 'relative' }}>
                      {place.isCustom && <span className="custom-tag" style={{ background: '#3b82f6', color: '#fff', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', position: 'absolute', right: '40px', top: '12px' }}>Custom Admin</span>}
                      <button className="save-star-btn" onClick={(e) => handleToggleSavePlace(place, e)}
                        style={{ position: 'absolute', right: '12px', top: '12px', background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: isSaved ? '#fbbf24' : '#cbd5e1' }}
                        title={isSaved ? "Remove from saved" : "Save place"}>
                        {isSaved ? '★' : '☆'}
                      </button>
                      <div className="node-title" style={{ paddingRight: '75px' }}>{place.name}</div>
                      <div className="node-address">{place.address}</div>
                      {Number.isFinite(Number(place.distanceKm)) && (
                        <div style={{ marginTop: '4px', fontSize: '0.72rem', color: '#94a3b8' }}>
                          {Number(place.distanceKm).toFixed(1)} km away
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="sidebar-footer">
            {!viewingSaved && (
              <button className="execute-scan-btn" onClick={fetchPlaces} disabled={isSearching}>
                {isSearching ? 'Searching...' : `Search ${activeCategory.label}`}
              </button>
            )}
          </div>
        </aside>

        <JourneyMap
          center={mapCenter}
          zoom={mapZoom}
          originPosition={userLocation || [CITIES[selectedCity].lat, CITIES[selectedCity].lng]}
          originLabel={userLocation ? 'Your current location' : `${selectedCity} start point`}
          places={listToRender}
          adminPlaces={adminMapOnlyPlaces}
          itinerary={itinerary}
          onSelectPlace={handleSelectPlace}
          onDeleteAdminPlace={handleDeleteAdminCustomPlace}
        />
      </main>

      {/* ADMIN ADD CUSTOM PLACE MODAL */}
      {showAdminPlaceModal && (
        <div className="modal-backdrop" onClick={() => setShowAdminPlaceModal(false)}>
          <div className="clean-modal-card" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <div className="clean-modal-header">
              <div>
                <span className="clean-modal-tag" style={{ background: '#2563eb', color: '#fff' }}>ADMIN CONSOLE</span>
                <h3>Add Custom Place / Pin</h3>
                <p className="clean-modal-sub">Add custom destinations directly to JourneyNavi maps</p>
              </div>
              <button className="close-x-btn" onClick={() => { setAdminFormError(''); setShowAdminPlaceModal(false); }}>&times;</button>
            </div>
            
            <div className="clean-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px' }}>
              <div>
                <label className="micro-label">Place Name *</label>
                <input 
                  type="text" 
                  className="editorial-input" 
                  placeholder="e.g. Annapurna View Resort" 
                  value={adminNewPlace.name}
                  onChange={e => setAdminNewPlace({ ...adminNewPlace, name: e.target.value })}
                />
              </div>

              <div>
                <label className="micro-label">Category *</label>
                <select 
                  className="editorial-select"
                  value={adminNewPlace.category}
                  onChange={e => setAdminNewPlace({ ...adminNewPlace, category: e.target.value })}
                >
                  {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
                </select>
              </div>

              <div>
                <label className="micro-label">Address / Area</label>
                <input 
                  type="text" 
                  className="editorial-input" 
                  placeholder="e.g. Lakeside, Pokhara" 
                  value={adminNewPlace.address}
                  onChange={e => setAdminNewPlace({ ...adminNewPlace, address: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="nav-ghost-btn"
                  style={{ flex: 1, minWidth: '150px' }}
                  onClick={() => {
                    setAdminNewPlace((prev) => ({
                      ...prev,
                      lat: mapCenter[0].toFixed(6),
                      lng: mapCenter[1].toFixed(6)
                    }));
                    setAdminFormError('');
                  }}
                >
                  Use Map Center
                </button>
                <button
                  type="button"
                  className="nav-ghost-btn"
                  style={{ flex: 1, minWidth: '150px' }}
                  onClick={() => {
                    if (!navigator.geolocation) {
                      setAdminFormError('Geolocation is not supported by this browser.');
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setAdminNewPlace((prev) => ({
                          ...prev,
                          lat: pos.coords.latitude.toFixed(6),
                          lng: pos.coords.longitude.toFixed(6)
                        }));
                        setAdminFormError('');
                      },
                      () => setAdminFormError('Unable to read your current location. Check browser permission.')
                    );
                  }}
                >
                  Use GPS
                </button>
              </div>

              <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                <label className="micro-label" style={{ color: '#2563eb' }}>Option A: Paste Google Maps Link or Coordinates</label>
                <input 
                  type="text" 
                  className="editorial-input" 
                  placeholder="e.g. https://maps.google.com/.../@27.7172,85.3240 or 27.7172,85.3240" 
                  value={adminNewPlace.googleMapsUrl}
                  onChange={e => {
                    const val = e.target.value;
                    const parsed = parseGoogleMapsInput(val);
                    setAdminNewPlace({ 
                      ...adminNewPlace, 
                      googleMapsUrl: val,
                      lat: parsed ? parsed.lat : adminNewPlace.lat,
                      lng: parsed ? parsed.lng : adminNewPlace.lng
                    });
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="micro-label">Latitude *</label>
                  <input 
                    type="number" 
                    step="any"
                    className="editorial-input" 
                    placeholder="27.6966" 
                    value={adminNewPlace.lat}
                    onChange={e => setAdminNewPlace({ ...adminNewPlace, lat: e.target.value })}
                  />
                </div>
                <div>
                  <label className="micro-label">Longitude *</label>
                  <input 
                    type="number" 
                    step="any"
                    className="editorial-input" 
                    placeholder="85.3591" 
                    value={adminNewPlace.lng}
                    onChange={e => setAdminNewPlace({ ...adminNewPlace, lng: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {adminFormError && (
              <div style={{ marginTop: '12px', padding: '9px 10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '6px', fontSize: '0.8rem' }}>
                ⚠️ {adminFormError}
              </div>
            )}

            <div className="clean-modal-footer" style={{ marginTop: '15px' }}>
              <button className="nav-ghost-btn" onClick={() => { setAdminFormError(''); setShowAdminPlaceModal(false); }}>Cancel</button>
              <button className="admin-submit-btn" style={{ background: '#2563eb', color: '#fff' }} onClick={handleAddAdminCustomPlace}>
                Save Place to Map ➔
              </button>
            </div>
          </div>
        </div>
      )}

      {showTransitModal && (
        <div className="modal-backdrop" onClick={() => setShowTransitModal(false)}>
          <div className="clean-modal-card" onClick={e => e.stopPropagation()}>
            <div className="clean-modal-header">
              <div>
                <span className="clean-modal-tag">ADD TO ITINERARY</span>
                <h3>{selectedPlaceForTransit?.name}</h3>
                <p className="clean-modal-sub">{selectedPlaceForTransit?.address}</p>
              </div>
              <button className="close-x-btn" onClick={() => setShowTransitModal(false)}>&times;</button>
            </div>
            
            <div className="clean-modal-body">
              <label className="micro-label">1. Choose Route Transport</label>
              <div className="clean-tiers-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginBottom: '15px' }}>
                {['bike', 'car', 'cycle', 'running', 'ride_hailing'].map(type => (
                  <div key={type} className={`clean-tier-card ${vehicleType === type ? 'active-tier' : ''}`} 
                    onClick={() => {
                      setVehicleType(type);
                      setFuelEfficiency(getDefaultEfficiency(type));
                    }}>
                    <span className="tier-icon">
                      {type === 'bike' ? '🏍️' : type === 'car' ? '🚗' : type === 'cycle' ? '🚲' : type === 'running' ? '👟' : '📱'}
                    </span>
                    <strong>{type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</strong>
                  </div>
                ))}
              </div>

              {(vehicleType === 'bike' || vehicleType === 'car') && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', padding: '8px 10px', background: '#f8fafc', borderRadius: '6px' }}>
                  <div style={{ flex: 1 }}>
                    <span className="micro-label" style={{ display: 'block' }}>Fuel efficiency</span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {vehicleType === 'bike' ? 'km per litre for your bike' : 'km per litre for your car'}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="0.5"
                    value={fuelEfficiency}
                    onChange={(e) => setFuelEfficiency(Math.max(1, Number(e.target.value) || 1))}
                    className="editorial-input"
                    style={{ width: '90px' }}
                  />
                </div>
              )}

              {vehicleType === 'ride_hailing' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', padding: '8px 10px', background: '#f8fafc', borderRadius: '6px' }}>
                  <div style={{ flex: 1 }}>
                    <span className="micro-label" style={{ display: 'block' }}>Ride service</span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {rideService === 'pathao' ? 'Base Rs. 60 + Rs. 35 per km' : 'Base Rs. 70 + Rs. 45 per km'}
                    </span>
                  </div>
                  <select
                    value={rideService}
                    onChange={(e) => setRideService(e.target.value)}
                    className="editorial-select"
                    style={{ width: '110px' }}
                  >
                    <option value="pathao">Pathao</option>
                    <option value="indrive">inDrive</option>
                  </select>
                </div>
              )}

              {routeError && (
                <div style={{ marginBottom: '12px', padding: '9px 10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '6px', fontSize: '0.8rem' }}>⚠️ {routeError}</div>
              )}
              <label className="micro-label">2. Estimated Spending at Stop (NPR)</label>
              <div className="clean-metrics-row" style={{ marginTop: '5px' }}>
                <div>
                  <label className="micro-label" style={{ color: '#64748b' }}>Accommodation</label>
                  <input type="number" className="editorial-input" value={stopSpend.accommodation} 
                    onChange={e => setStopSpend({...stopSpend, accommodation: clampNumber(e.target.value)})} placeholder="e.g. 1500" />
                </div>
                <div>
                  <label className="micro-label" style={{ color: '#64748b' }}>Food / Entry Fees</label>
                  <input type="number" className="editorial-input" value={stopSpend.foodAndActivities} 
                    onChange={e => setStopSpend({...stopSpend, foodAndActivities: clampNumber(e.target.value)})} placeholder="e.g. 500" />
                </div>
              </div>
            </div>

            <div className="clean-modal-footer">
              <button className="nav-ghost-btn" onClick={() => setShowTransitModal(false)}>Cancel</button>
              <button className="admin-submit-btn" onClick={handleConfirmTransitRoute} disabled={isRouting}>{isRouting ? 'Calculating route…' : 'Add to Journey ➔'}</button>
            </div>
          </div>
        </div>
      )}

      {showFinalizeModal && (
        <div className="modal-backdrop" onClick={() => setShowFinalizeModal(false)}>
          <div className="clean-modal-card" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
            <div className="clean-modal-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '15px' }}>
              <div>
                <span className="clean-modal-tag" style={{ background: '#10b981', color: 'white' }}>CHECKOUT SUMMARY</span>
                <h3 style={{ fontSize: '1.5rem', marginTop: '5px' }}>Journey Financial Report</h3>
              </div>
              <button className="close-x-btn" onClick={() => setShowFinalizeModal(false)}>&times;</button>
            </div>
            
            <BudgetReport totalBudget={totalBudget} totalSpent={totalSpent} budgets={budgets} />

            <div className="clean-modal-footer" style={{ justifyContent: 'center', paddingTop: '20px' }}>
              <button className="admin-submit-btn" style={{ width: '100%', fontSize: '1.1rem', padding: '12px' }} onClick={handleFinalizeJourney} disabled={!currentUser}>
                {currentUser ? 'Save Journey & Close ➔' : 'Sign In to Save Journey'}
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            right: '20px',
            bottom: '20px',
            zIndex: 3000,
            maxWidth: '360px',
            padding: '11px 14px',
            borderRadius: '8px',
            background: toast.type === 'warning' ? '#fffbeb' : '#0f172a',
            color: toast.type === 'warning' ? '#92400e' : '#fff',
            border: toast.type === 'warning' ? '1px solid #fde68a' : '1px solid #334155',
            boxShadow: '0 12px 30px rgba(15, 23, 42, 0.18)',
            fontSize: '0.84rem',
            fontWeight: 600
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

class MainPageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }
  componentDidCatch(error) {
    console.error('JourneyNavi render error:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '30px', background: '#f8fafc' }}>
          <div style={{ maxWidth: '620px', width: '100%', background: '#fff', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', boxShadow: '0 20px 50px rgba(15,23,42,.10)' }}>
            <h2 style={{ marginTop: 0 }}>JourneyNavi could not render this screen</h2>
            <p style={{ color: '#64748b', lineHeight: 1.6 }}>A runtime error was caught instead of leaving a blank screen.</p>
            <div style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', borderRadius: '7px', padding: '10px', fontSize: '0.8rem', marginBottom: '15px', wordBreak: 'break-word' }}>{this.state.message}</div>
            <button type="button" onClick={() => window.location.reload()} style={{ border: 'none', borderRadius: '7px', padding: '10px 14px', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Reload JourneyNavi</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function MainPage(props) {
  return (
    <MainPageErrorBoundary>
      <MainPageContent {...props} />
    </MainPageErrorBoundary>
  );
}
