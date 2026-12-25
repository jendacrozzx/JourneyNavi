import React from 'react';
import './LandingPage.css';

const ArrowRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

export default function LandingPage({
  onEnterApp,
  onOpenAdminModal,
  onOpenAuthModal,
  currentUser,
  onLogout
}) {
  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="landing-page-wrapper">
      <nav className="landing-top-nav">
        <div className="landing-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="brand-dot"></span>
          <span className="brand-title">JourneyNavi</span>
        </div>

        <div className="landing-nav-right">
          {currentUser ? (
            <>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#334155' }}>
                Hi, {currentUser.name || currentUser.email}
              </span>
              <button className="nav-ghost-btn" onClick={onLogout}>
                Sign Out
              </button>
              <button className="nav-solid-btn" onClick={() => onEnterApp()}>
                Get Started
              </button>
              {isAdmin && (
                <>
                  <div className="nav-divider"></div>
                  <button className="admin-access-btn" onClick={onOpenAdminModal}>
                    <span className="admin-icon">🛡️</span> Admin Console
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <button className="nav-ghost-btn" onClick={onOpenAuthModal}>
                Sign In
              </button>
              <button className="nav-solid-btn" onClick={() => onEnterApp()}>
                Get Started
              </button>
              <div className="nav-divider"></div>
              <button className="admin-access-btn" onClick={onOpenAdminModal}>
                <span className="admin-icon">🛡️</span> Admin Login
              </button>
            </>
          )}
        </div>
      </nav>

      <main className="landing-hero-container">
        <div className="hero-badge-wrapper">
          <span className="metadata-tag">BCA 4TH SEMESTER PROJECT</span>
        </div>

        <h1 className="hero-main-title">
          Smart geospatial routing <br />
          <span className="hero-highlight">made simple &amp; fast.</span>
        </h1>

        <p className="hero-subtitle">
          A map-based trip planner for Nepal built on OpenStreetMap and OSRM. Search nearby
          places, draw road routes, estimate costs in NPR and check the weather in one place.
        </p>

        {/* Hero Actions */}
        <div className="hero-cta-group">
          <button className="hero-primary-btn" onClick={() => onEnterApp()}>
            <span>Launch Workspace</span>
            <ArrowRightIcon />
          </button>
        </div>

        <div className="architectural-grid">
          <div className="grid-item">
            <div className="grid-item-icon">🌍</div>
            <h3>Nearby Places</h3>
            <p>Search hotels, fuel pumps, hospitals, supermarkets and cafes within 10 km of your starting point.</p>
          </div>
          <div className="grid-item">
            <div className="grid-item-icon">🗺️</div>
            <h3>Route &amp; Distance</h3>
            <p>Draw the road route with OSRM and see the distance and travel time for your chosen mode.</p>
          </div>
          <div className="grid-item">
            <div className="grid-item-icon">💰</div>
            <h3>Trip Budget</h3>
            <p>Estimate fuel or ride fare, add stay and food costs, and compare them against your budget.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
