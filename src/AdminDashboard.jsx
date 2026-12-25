import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import './AdminDashboard.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const PIN_STORAGE_KEY = 'bca_admin_places';
const PIN_CATEGORIES = [
  { id: 'lodging', label: 'Stays & Hotels' },
  { id: 'gas', label: 'Gas Stations' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'supermarket', label: 'Supermarkets' },
  { id: 'cafe', label: 'Cafes' },
  { id: 'restaurant', label: 'Restaurants' }
];

function loadSavedPins() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PIN_STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
      .map((p) => ({
        ...p,
        id: p.id || `custom_admin_${Date.now()}`,
        name: p.name || p.title || 'Custom Pin',
        category: p.category || 'lodging',
        isCustom: true
      }));
  } catch {
    return [];
  }
}

function savePins(pins) {
  try {
    window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(pins));
  } catch {
    // Ignore storage errors (private mode / full storage)
  }
}

// Helper component to fly the map smoothly to the pasted location
function MapFlyTo({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 14, { duration: 1.5 });
    }
  }, [center, map]);
  return null;
}

// Helper function to parse coordinates from Google Maps URLs or direct lat,lng text
function parseCoordinatesInput(input) {
  const cleanInput = input.trim();

  const latLngRegex = /(-?\d+\.\d+),\s*(-?\d+\.\d+)/;
  const matchDirect = cleanInput.match(latLngRegex);
  if (matchDirect) {
    return { lat: parseFloat(matchDirect[1]), lng: parseFloat(matchDirect[2]) };
  }

  const gmapsRegex = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
  const matchGmaps = cleanInput.match(gmapsRegex);
  if (matchGmaps) {
    return { lat: parseFloat(matchGmaps[1]), lng: parseFloat(matchGmaps[2]) };
  }

  const queryRegex = /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/;
  const matchQuery = cleanInput.match(queryRegex);
  if (matchQuery) {
    return { lat: parseFloat(matchQuery[1]), lng: parseFloat(matchQuery[2]) };
  }

  return null;
}

export default function AdminDashboard({ currentUser, authToken, onOpenWorkspace, onLogout }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Custom map pins shared with the admin workspace via localStorage
  const [pins, setPins] = useState(() => loadSavedPins());
  const [pinTitleInput, setPinTitleInput] = useState('');
  const [pinCategory, setPinCategory] = useState('lodging');
  const [mapInputText, setMapInputText] = useState('');
  const [activeMapCenter, setActiveMapCenter] = useState([27.7172, 85.3240]);

  const updatePins = (updater) => {
    setPins((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      savePins(next);
      return next;
    });
  };

  const API_URL = 'http://localhost/backend/admin_get_users.php';

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch(API_URL, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setUsers(data.data);
      } else {
        setErrorMessage(data.message || 'Failed to fetch users.');
      }
    } catch {
      setErrorMessage('Could not connect to backend server. Check if XAMPP Apache is running.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleDeleteUser = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove user "${name}"?`)) return;

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setUsers(prev => prev.filter(u => u.id !== id));
      } else {
        alert(data.message || 'Error deleting user.');
      }
    } catch {
      alert('Network error while deleting user.');
    }
  };

  const handleAddCustomPin = (e) => {
    e.preventDefault();
    const coords = parseCoordinatesInput(mapInputText);
    if (!coords) {
      alert("Invalid coordinates or Google Maps link. Please paste a link containing '@lat,lng' or direct coordinates like '27.7172, 85.3240'.");
      return;
    }

    const name = pinTitleInput.trim() || `Custom Pin #${pins.length + 1}`;
    const newPin = {
      id: `custom_admin_${Date.now()}`,
      name,
      address: `Lat: ${coords.lat.toFixed(4)}, Lng: ${coords.lng.toFixed(4)}`,
      category: pinCategory,
      lat: coords.lat,
      lng: coords.lng,
      googleMapsUrl: /^https?:\/\//i.test(mapInputText.trim()) ? mapInputText.trim() : '',
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    updatePins(prev => [newPin, ...prev]);
    setActiveMapCenter([coords.lat, coords.lng]);
    setPinTitleInput('');
    setMapInputText('');
  };

  const filteredUsers = users.filter(
    u =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.role || 'user').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="admin-dash-wrapper">
      {/* Top Bar */}
      <header className="admin-dash-header">
        <div className="admin-dash-brand">
          <span className="brand-dot pulse"></span>
          <h2>JourneyNavi <span>Admin Console</span></h2>
        </div>
        <div className="admin-dash-controls">
          {currentUser && (
            <span style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600 }}>
              {currentUser.name} ({currentUser.email})
            </span>
          )}
          <button className="refresh-btn" onClick={fetchUsers}>↻ Refresh Data</button>
          {onOpenWorkspace && (
            <button className="refresh-btn" onClick={onOpenWorkspace}>Map Workspace</button>
          )}
          <button className="exit-admin-btn" onClick={onLogout}>Sign Out</button>
        </div>
      </header>

      {/* Main Console Content */}
      <div className="admin-dash-body">
        {/* Metric Cards */}
        <div className="admin-metrics-grid">
          <div className="metric-card">
            <span className="metric-label">TOTAL REGISTERED ACCOUNTS</span>
            <div className="metric-value">{users.length}</div>
            <span className="metric-sub">Synced with journeynavi_db</span>
          </div>
          <div className="metric-card">
            <span className="metric-label">CUSTOM ADMIN PINS</span>
            <div className="metric-value">{pins.length}</div>
            <span className="metric-sub">Saved in this browser</span>
          </div>
          <div className="metric-card highlight-card">
            <span className="metric-label">SYSTEM STATUS</span>
            <div className="metric-value text-positive">ONLINE</div>
            <span className="metric-sub">Database Auth Active</span>
          </div>
        </div>

        {/* Layout Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: '1.5rem', alignItems: 'start' }}>
          {/* Left Column: User Database Records */}
          <div className="admin-table-container">
            <div className="table-header-bar">
              <div>
                <h3>User Database Records</h3>
                <p className="table-sub">Live data fetched from MySQL `users` table</p>
              </div>
              <input
                type="text"
                className="admin-search-input"
                placeholder="Search by name, email or role..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="admin-loading-state">Loading user records...</div>
            ) : errorMessage ? (
              <div className="admin-error-state">{errorMessage}</div>
            ) : filteredUsers.length === 0 ? (
              <div className="admin-empty-state">No user records found matching your query.</div>
            ) : (
              <div className="table-responsive">
                <table className="admin-user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>USER NAME</th>
                      <th>EMAIL ADDRESS</th>
                      <th>ROLE</th>
                      <th>REGISTERED ON</th>
                      <th style={{ textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => {
                      const isSelf = Number(user.id) === Number(currentUser?.id);
                      const role = user.role === 'admin' ? 'admin' : 'user';
                      return (
                        <tr key={user.id}>
                          <td className="col-id">#{user.id}</td>
                          <td className="col-name">
                            <div className="user-avatar-small">{user.name.charAt(0).toUpperCase()}</div>
                            <strong>{user.name}</strong>
                          </td>
                          <td className="col-email">{user.email}</td>
                          <td>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              background: role === 'admin' ? '#dbeafe' : '#f1f5f9',
                              color: role === 'admin' ? '#1d4ed8' : '#475569'
                            }}>
                              {role}
                            </span>
                          </td>
                          <td className="col-date">
                            {user.created_at ? new Date(user.created_at).toLocaleString() : 'N/A'}
                          </td>
                          <td className="col-actions">
                            {isSelf ? (
                              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Current Admin</span>
                            ) : (
                              <button
                                className="delete-user-btn"
                                onClick={() => handleDeleteUser(user.id, user.name)}
                              >
                                Remove Account
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Column: Custom Map Pin Drop & Embedded Leaflet View */}
          <div className="admin-table-container" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="table-header-bar">
              <div>
                <h3>Custom Pin Drop &amp; Map</h3>
                <p className="table-sub">Saved pins also appear in the admin map workspace</p>
              </div>
            </div>

            <form onSubmit={handleAddCustomPin} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', letterSpacing: '0.5px' }}>PLACE NAME</label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%', marginTop: '0.2rem' }}
                  placeholder="e.g. Lakeside View Hotel"
                  value={pinTitleInput}
                  onChange={e => setPinTitleInput(e.target.value)}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', letterSpacing: '0.5px' }}>CATEGORY</label>
                <select
                  className="admin-search-input"
                  style={{ width: '100%', marginTop: '0.2rem' }}
                  value={pinCategory}
                  onChange={e => setPinCategory(e.target.value)}
                >
                  {PIN_CATEGORIES.map(cat => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', letterSpacing: '0.5px' }}>GOOGLE LINK OR COORDS</label>
                <input
                  type="text"
                  className="admin-search-input"
                  style={{ width: '100%', marginTop: '0.2rem' }}
                  placeholder="Paste URL or '27.7172, 85.3240'"
                  value={mapInputText}
                  onChange={e => setMapInputText(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                style={{
                  padding: '0.65rem',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  background: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  boxShadow: '0 2px 4px rgba(37,99,235,0.2)'
                }}
              >
                + Save Pin &amp; Focus Map
              </button>
            </form>

            <div style={{ width: '100%', height: '240px', borderRadius: '10px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
              <MapContainer center={activeMapCenter} zoom={13} style={{ width: '100%', height: '100%' }}>
                <TileLayer
                  attribution='&copy; OpenStreetMap contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapFlyTo center={activeMapCenter} />
                {pins.map(pin => (
                  <Marker key={pin.id} position={[pin.lat, pin.lng]}>
                    <Popup>
                      <div style={{ fontSize: '0.8rem', color: '#1e293b' }}>
                        <strong>{pin.name}</strong>
                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{pin.address}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '180px', overflowY: 'auto' }}>
              {pins.length === 0 ? (
                <div style={{ fontSize: '0.75rem', color: '#64748b', padding: '0.4rem 0' }}>
                  No custom pins saved yet.
                </div>
              ) : pins.map(pin => (
                <div
                  key={pin.id}
                  onClick={() => setActiveMapCenter([pin.lat, pin.lng])}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>{pin.name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{pin.address}</div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updatePins(prev => prev.filter(p => p.id !== pin.id));
                    }}
                    style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '3px 8px', fontSize: '0.65rem', borderRadius: '4px', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
