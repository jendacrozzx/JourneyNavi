import React from 'react';
import { NOC_OFFICIAL_URLS } from '../utils/fuel';

export default function FuelPricePanel({
  fuelType,
  fuelPrice,
  onFuelTypeChange,
  onFuelPriceChange
}) {
  const handlePriceChange = (event) => {
    const nextValue = Number(event.target.value);
    onFuelPriceChange(Number.isFinite(nextValue) ? Math.max(0, nextValue) : 0);
  };

  return (
    <div className="control-card" style={{ background: '#f0fdf4', borderColor: '#86efac' }}>
      <label style={{ color: '#166534', fontWeight: 'bold', marginBottom: '8px', display: 'block' }}>
        ⛽ Fuel Prices (NOC)
      </label>
      <p style={{ fontSize: '0.76rem', color: '#475569', margin: '0 0 10px 0', lineHeight: 1.45 }}>
        Check the latest official petrol &amp; diesel rates on the Nepal Oil Corporation website, then enter the rate below for trip costing.
      </p>

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '10px' }}>
        <select
          className="editorial-select"
          value={fuelType}
          onChange={(event) => onFuelTypeChange(event.target.value)}
          style={{ flex: 1, padding: '6px 8px' }}
        >
          <option value="petrol">Petrol</option>
          <option value="diesel">Diesel</option>
        </select>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Rs.</span>
          <input
            type="number"
            min="0"
            step="0.5"
            value={fuelPrice}
            onChange={handlePriceChange}
            style={{ width: '80px', padding: '5px 6px', border: '1px solid #cbd5e1', borderRadius: '5px', textAlign: 'right' }}
            aria-label="Fuel rate in NPR per litre"
          />
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>/L</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <a
          href={NOC_OFFICIAL_URLS.petrol}
          target="_blank"
          rel="noreferrer"
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '7px 10px',
            borderRadius: '6px',
            background: '#166534',
            color: '#ffffff',
            fontSize: '0.78rem',
            fontWeight: 600,
            textDecoration: 'none'
          }}
        >
          Petrol Prices (NOC) ↗
        </a>
        <a
          href={NOC_OFFICIAL_URLS.diesel}
          target="_blank"
          rel="noreferrer"
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '7px 10px',
            borderRadius: '6px',
            background: '#ffffff',
            color: '#166534',
            border: '1px solid #86efac',
            fontSize: '0.78rem',
            fontWeight: 600,
            textDecoration: 'none'
          }}
        >
          Diesel Prices (NOC) ↗
        </a>
      </div>
    </div>
  );
}
