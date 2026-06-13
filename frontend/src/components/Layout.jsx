import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { path: '/dashboard', icon: '🏠', label: 'Dashboard' },
  { path: '/matches', icon: '⚽', label: 'Partidos' },
  { path: '/rooms', icon: '🏟️', label: 'Salas' },
  { path: '/leaderboard', icon: '🏆', label: 'Clasificación' },
  { path: '/profile', icon: '👤', label: 'Mi Perfil' },
];

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (path) => {
    navigate(path);
    setMobileOpen(false);
  };

  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U';

  return (
    <div className="app-layout">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 99 }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="brand-icon">⚽</div>
          <div className="brand-text">
            <h2>Mundial 2026</h2>
            <span>Predicciones</span>
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          <span className="nav-section-label">Menú Principal</span>
          {navItems.map(item => (
            <button
              key={item.path}
              className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => handleNav(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}

          {isAdmin && (
            <>
              <span className="nav-section-label" style={{ marginTop: '0.75rem' }}>Admin</span>
              <button className="nav-link" onClick={() => handleNav('/matches')}>
                <span className="nav-icon">⚙️</span>
                Gestionar Partidos
              </button>
            </>
          )}
        </nav>

        {/* User section */}
        <div className="sidebar-user">
          <div className="user-info">
            <div className="user-avatar" style={{ background: user?.avatar_color || '#6366f1', color: 'white' }}>
              {initials}
            </div>
            <div className="user-meta">
              <h4>{user?.username}</h4>
              <span>🏅 {user?.total_points || 0} pts</span>
            </div>
          </div>
          <button className="btn-logout" onClick={logout}>
            <span>🚪</span> Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        {/* Mobile header */}
        <div className="mobile-header" style={{ display: 'none', marginBottom: '1rem' }}>
          <button
            style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.5rem', cursor: 'pointer' }}
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            ☰
          </button>
          <span style={{ fontWeight: 700, fontFamily: 'Outfit' }}>⚽ Mundial 2026</span>
          <div
            className="user-avatar"
            style={{ background: user?.avatar_color, color: 'white', width: 32, height: 32, fontSize: '0.75rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
          >
            {initials}
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  );
}
