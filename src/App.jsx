import React, { useState } from 'react';
import LandingPage from './LandingPage.jsx';
import MainPage from './MainPage.jsx';
import Signin from './Signin.jsx';
import Signup from './Signup.jsx';
import AdminLoginModal from './AdminLoginModal.jsx';
import AdminDashboard from './AdminDashboard.jsx';

export default function App() {
  const [currentView, setCurrentView] = useState('landing'); // 'landing' | 'main'
  const [adminView, setAdminView] = useState('dashboard');   // 'dashboard' | 'workspace'
  const [authMode, setAuthMode] = useState(null);            // 'signin' | 'signup' | null
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);      // { id, name, email, role }
  const [authToken, setAuthToken] = useState(null);

  // Derive role strictly from the authenticated user returned by the database
  const userRole = currentUser?.role === 'admin' ? 'admin' : 'user';
  const isAdmin = userRole === 'admin';

  const handleLoginSuccess = (userData, token) => {
    setCurrentUser(userData);
    setAuthToken(token || null);
    setAuthMode(null);
    setShowAdminModal(false);

    if (userData?.role === 'admin') {
      setAdminView('dashboard');
    } else {
      setCurrentView('main');
    }
  };

  const handleLogout = async () => {
    const tokenToRevoke = authToken;
    setCurrentUser(null);
    setAuthToken(null);
    setAdminView('dashboard');
    setShowAdminModal(false);
    setCurrentView('landing');

    if (tokenToRevoke) {
      try {
        await fetch('http://localhost/backend/auth.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenToRevoke}`,
          },
          body: JSON.stringify({ action: 'logout' }),
        });
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
  };

  // Prevent normal signed-in users from ever opening the admin login modal
  const handleOpenAdminModal = () => {
    if (isAdmin) {
      setAdminView('dashboard');
      return;
    }
    if (!currentUser) {
      setShowAdminModal(true);
    }
  };

  // Render Admin Dashboard when an authenticated admin is on the dashboard view
  if (isAdmin && adminView === 'dashboard') {
    return (
      <AdminDashboard
        currentUser={currentUser}
        authToken={authToken}
        onOpenWorkspace={() => setAdminView('workspace')}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      {currentView === 'landing' && !isAdmin ? (
        <LandingPage
          onEnterApp={() => setCurrentView('main')}
          onOpenAdminModal={handleOpenAdminModal}
          onOpenAuthModal={() => setAuthMode('signin')}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      ) : (
        <MainPage
          initialRole={userRole}
          onBackToLanding={() => {
            if (isAdmin) {
              setAdminView('dashboard');
            } else {
              setCurrentView('landing');
            }
          }}
          onOpenAdminModal={handleOpenAdminModal}
          onOpenAdminDashboard={() => setAdminView('dashboard')}
          onOpenAuthModal={() => setAuthMode('signin')}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      )}

      {/* Unified Sign In / Sign Up Modal */}
      {authMode && (
        <div className="modal-backdrop" onClick={() => setAuthMode(null)}>
          <div className="clean-modal-card" onClick={e => e.stopPropagation()}>
            <button
              className="close-x-btn"
              onClick={() => setAuthMode(null)}
              aria-label="Close modal"
            >
              &times;
            </button>

            {authMode === 'signin' ? (
              <Signin
                onSwitchToSignup={() => setAuthMode('signup')}
                onLoginSuccess={handleLoginSuccess}
                onClose={() => setAuthMode(null)}
              />
            ) : (
              <Signup
                onSwitchToSignin={() => setAuthMode('signin')}
                onClose={() => setAuthMode(null)}
              />
            )}
          </div>
        </div>
      )}

      {/* Database-backed Admin Login Modal (only available when signed out) */}
      {showAdminModal && !currentUser && (
        <AdminLoginModal
          onClose={() => setShowAdminModal(false)}
          onAdminSuccess={handleLoginSuccess}
        />
      )}
    </>
  );
}
