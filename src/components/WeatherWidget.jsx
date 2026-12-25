import { useState, useEffect } from 'react';

const WeatherWidget = ({ latitude = 27.71, longitude = 85.32, locationName = 'Kathmandu' }) => {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const fetchWeather = async () => {
      setLoading(true);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m&timezone=auto`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
        const data = await response.json();
        if (active) setWeather(data.current || null);
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Weather fetch failed:', error);
        }
        if (active) setWeather(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchWeather();
    return () => {
      active = false;
      controller.abort();
    };
  }, [latitude, longitude]);

  const boxStyle = {
    padding: '16px 18px',
    background: '#f8fafc',
    border: '1px solid #dbeafe',
    borderRadius: '10px',
    textAlign: 'center'
  };

  if (loading) {
    return <div style={boxStyle}>Loading weather for {locationName}...</div>;
  }

  if (!weather) {
    return <div style={{ ...boxStyle, color: '#b91c1c' }}>Weather is not available right now.</div>;
  }

  return (
    <div style={boxStyle}>
      <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', color: '#1e3a8a' }}>
        Current Weather in {locationName}
      </h3>
      <div style={{ fontSize: '1.55rem', fontWeight: 700, color: '#1d4ed8', lineHeight: 1.2 }}>
        {weather.temperature_2m}°C
      </div>
      <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
        Wind speed: {weather.wind_speed_10m} km/h
      </p>
    </div>
  );
};

export default WeatherWidget;
