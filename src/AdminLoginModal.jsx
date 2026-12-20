import React, { useState } from 'react';
import './App.css';

export default function AdminLoginModal({ onClose, onAdminSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminAuth = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      const res = await fetch('http://localhost/backend/auth.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'signin',
          email,
          password,
          requireRole: 'admin'
        })
      });
      const data = await res.json();

      if (data.status === 'success' && data.user?.role === 'admin') {
        onAdminSuccess(data.user, data.token);
      } else {
        setErrorMessage(data.message || 'Invalid administrator credentials.');
      }
    } catch (err) {
      console.error('Admin login error:', err);
      setErrorMessage('Failed to connect to the server. Check if XAMPP Apache is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="admin-console-card" onClick={e => e.stopPropagation()}>
        <div className="admin-card-inner">
          <div className="admin-badge-head">
            <span>ADMINISTRATOR LOGIN</span>
            <button type="button" className="close-x-btn" onClick={onClose}>&times;</button>
          </div>

          <h2>Admin Sign In</h2>
          <p className="admin-desc">
            Sign in with your administrator email and password verified against the MySQL database.
          </p>

          <div style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '10px',
            padding: '0.75rem 0.95rem',
            marginBottom: '1.15rem',
            fontSize: '0.86rem',
            lineHeight: 1.55,
            color: '#334155',
            textAlign: 'left'
          }}>
            <div style={{
              fontWeight: 800,
              color: '#1d4ed8',
              fontSize: '0.72rem',
              letterSpacing: '0.6px',
              marginBottom: '0.2rem'
            }}>
              DEMO ADMIN CREDENTIALS
            </div>
            <div>Email: <strong style={{ color: '#0f172a' }}>admin@gmail.com</strong></div>
            <div>Password: <strong style={{ color: '#0f172a' }}>admin123</strong></div>
          </div>

          <form onSubmit={handleAdminAuth} className="admin-form">
            <div className={`form-field ${errorMessage ? 'shake-error' : ''}`}>
              <label>Admin Email (admin@gmail.com)</label>
              <input
                type="email"
                placeholder="admin@gmail.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className={`form-field ${errorMessage ? 'shake-error' : ''}`}>
              <label>Password (admin123)</label>
              <input
                type="password"
                placeholder="Enter admin123"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              {errorMessage && <span className="error-text">{errorMessage}</span>}
            </div>

            <div className="admin-modal-buttons">
              <button type="submit" className="admin-submit-btn" disabled={loading}>
                {loading ? 'Verifying...' : 'Sign In as Admin'}
              </button>
              <button
                type="button"
                className="nav-ghost-btn"
                style={{
                  width: '100%',
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#334155',
                  padding: '0.75rem 1.25rem',
                  borderRadius: '10px',
                  fontWeight: 600
                }}
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
