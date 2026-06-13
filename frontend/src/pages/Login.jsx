import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const FEATURE_CHIPS = [
  { icon: '🏆', label: 'Sistema de Puntos' },
  { icon: '🏟️', label: 'Salas Privadas' },
  { icon: '🤖', label: 'Análisis IA' },
];

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  /* ── Validation ── */
  const validate = () => {
    const errs = {};
    if (!form.email.trim()) {
      errs.email = 'El correo es obligatorio.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = 'Ingresa un correo válido.';
    }
    if (!form.password) {
      errs.password = 'La contraseña es obligatoria.';
    } else if (form.password.length < 6) {
      errs.password = 'Mínimo 6 caracteres.';
    }
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (serverError) setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setLoading(true);
    setServerError('');
    try {
      await login(form.email.trim(), form.password);
      addToast('¡Bienvenido de vuelta! ⚽', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        'Credenciales incorrectas. Intenta de nuevo.';
      setServerError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  /* ── Render ── */
  return (
    <div className="auth-page">
      <div className="auth-container">

        {/* ═══ Header ═══ */}
        <div className="auth-header">
          <div className="auth-logo">⚽</div>
          <h1>Mundial 2026</h1>
          <p>Predice. Compite. Gana.</p>

          {/* Feature chips */}
          <div style={{
            display: 'flex',
            gap: '0.5rem',
            justifyContent: 'center',
            flexWrap: 'wrap',
            marginTop: '1.25rem',
          }}>
            {FEATURE_CHIPS.map((chip) => (
              <span
                key={chip.label}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.3rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  color: 'var(--accent-gold)',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  letterSpacing: '0.02em',
                  backdropFilter: 'blur(6px)',
                }}
              >
                {chip.icon} {chip.label}
              </span>
            ))}
          </div>
        </div>

        {/* ═══ Card ═══ */}
        <div className="auth-card" style={{ position: 'relative', overflow: 'hidden' }}>
          {/* Gold top accent bar */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '3px',
            background: 'var(--gradient-gold)',
          }} />

          <h2 style={{
            fontSize: '1.2rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '1.5rem',
            marginTop: '0.5rem',
          }}>
            Iniciar Sesión
          </h2>

          {/* Server error banner */}
          {serverError && (
            <div style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--accent-red)',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              animation: 'fadeIn 0.25s ease',
            }}>
              <span style={{ fontSize: '1rem' }}>⚠️</span>
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* Email field */}
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Correo electrónico
              </label>
              <input
                id="login-email"
                className="form-input"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="tu@correo.com"
                autoComplete="email"
                disabled={loading}
                style={errors.email ? { borderColor: 'var(--accent-red)', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' } : {}}
              />
              {errors.email && (
                <span className="form-error">⚠ {errors.email}</span>
              )}
            </div>

            {/* Password field */}
            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Contraseña
              </label>
              <input
                id="login-password"
                className="form-input"
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                autoComplete="current-password"
                disabled={loading}
                style={errors.password ? { borderColor: 'var(--accent-red)', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' } : {}}
              />
              {errors.password && (
                <span className="form-error">⚠ {errors.password}</span>
              )}
            </div>

            {/* Submit button */}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '0.875rem 1.25rem',
                fontSize: '0.95rem',
                letterSpacing: '0.02em',
                marginTop: '0.5rem',
              }}
            >
              {loading ? (
                <>
                  <span style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid rgba(26,14,0,0.35)',
                    borderTopColor: '#1a0e00',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'loginSpin 0.7s linear infinite',
                    flexShrink: 0,
                  }} />
                  Entrando…
                </>
              ) : (
                <>⚽ Entrar al Mundial</>
              )}
            </button>
          </form>

          {/* Divider */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            margin: '1.5rem 0 0',
          }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>o continúa con</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-color)' }} />
          </div>

          {/* Social hint row */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '0.75rem',
            marginTop: '1rem',
          }}>
            {['🌍 Registrarse Gratis'].map((label) => (
              <button
                key={label}
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1, justifyContent: 'center', fontSize: '0.8rem' }}
                onClick={() => navigate('/register')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ═══ Footer ═══ */}
        <div className="auth-footer">
          ¿No tienes cuenta?{' '}
          <a
            onClick={() => navigate('/register')}
            style={{ cursor: 'pointer' }}
          >
            Regístrate gratis →
          </a>
        </div>
      </div>

      <style>{`
        @keyframes loginSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
