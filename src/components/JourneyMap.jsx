import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Vite bundles marker images with hashed paths, so set them explicitly.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

const originIcon = new L.Icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Moves the map when the selected city or place changes.
function MapViewController({ center, zoom, activePlace }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      const targetCenter = activePlace ? [center[0], center[1] - 0.01] : center;
      map.flyTo(targetCenter, zoom, { duration: 1.5 });
    }
  }, [center, zoom, activePlace, map]);
  return null;
}

// Recalculates Leaflet container size after window resize.
function MapResizeHandler() {
  const map = useMap();
  useEffect(() => {
    const refresh = () => map.invalidateSize({ pan: false });
    const timer = window.setTimeout(refresh, 150);
    window.addEventListener('resize', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', refresh);
    };
  }, [map]);
  return null;
}

export default function JourneyMap({
  center,
  zoom,
  originPosition,
  originLabel,
  places,
  adminPlaces,
  itinerary,
  onSelectPlace,
  onDeleteAdminPlace
}) {
  return (
<section className="map-wrapper" style={{ minHeight: '520px', height: '100%' }}>
  <MapContainer center={center} zoom={zoom} zoomControl={false} style={{ width: '100%', height: '100%', minHeight: '520px' }}>
    <MapViewController center={center} zoom={zoom} />
    <MapResizeHandler />
    <ZoomControl position="topright" />
    <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Marker position={originPosition} icon={originIcon}>
      <Popup><strong>{originLabel}</strong></Popup>
    </Marker>
    
    {places.map(place => (
      <Marker key={`search_${place.id}`} position={[place.lat, place.lng]} eventHandlers={{ click: () => onSelectPlace(place) }}>
        <Popup>
          <div className="map-popup-card">
            <strong>{place.name}</strong>
            <span>{place.address}</span>
            {place.isCustom && place.googleMapsUrl && (
              <a href={place.googleMapsUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.75rem', color: '#2563eb' }}>
                Open source map link ↗
              </a>
            )}
            <button className="popup-route-trigger" onClick={() => onSelectPlace(place)}>Add to Itinerary</button>
          </div>
        </Popup>
      </Marker>
    ))}

    {adminPlaces.map((place) => (
      <Marker key={`admin_map_${place.id}`} position={[Number(place.lat), Number(place.lng)]}>
        <Popup>
          <div className="map-popup-card">
            <strong>{place.name}</strong>
            <span>{place.address}</span>
            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Admin custom location</span>
            <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
              <button
                className="popup-route-trigger"
                onClick={() => onSelectPlace(place)}
                style={{ flex: 1 }}
              >
                Add to Itinerary
              </button>
              <button
                onClick={() => onDeleteAdminPlace(place.id)}
                style={{ border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', borderRadius: '4px', padding: '5px 7px', cursor: 'pointer' }}
              >
                Delete
              </button>
            </div>
          </div>
        </Popup>
      </Marker>
    ))}

    {itinerary.map((stop, index) => (
      <React.Fragment key={stop.id}>
        <Marker position={[stop.place.lat, stop.place.lng]}>
          <Popup>
            <strong>Stop {index + 1}: {stop.place.name}</strong><br/>
            {stop.info.distance} • {stop.info.duration}
          </Popup>
        </Marker>
        {stop.geometry && <Polyline color="#2563eb" opacity={0.85} positions={stop.geometry} weight={5} />}
      </React.Fragment>
    ))}
  </MapContainer>
</section>
  );
}
