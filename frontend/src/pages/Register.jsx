import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* Scoring rules shown in the card for motivation */
const SCORING_RULES = [
  { pts: 5, icon: '🎯', desc: 'Resultado exacto (marcador exacto)' },
  { pts: 3, icon: '✅', desc: 'Ganador correcto + diferencia de goles' },
  { pts: 2, icon: '👍', desc: 'Solo aciertas el ganador' },
  { pts: 1, icon: '🤝', desc: 'Empate correcto (sin marcador exacto)' },
  { pts: 0, icon: '❌', desc: 'Predicción incorrecta' },
];

/* Feature chips */
const FEATURE_CHIPS = [
  { icon: '🏆', label: 'Sistema de Puntos' },
  { icon: '🏟️', label: 'Salas Privadas' },
  { icon: '🤖', label: 'Análisis IA' },
];

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  /* ── Validation ── */
  const validate = () => {
    const errs = {};

    if (!form.username.trim()) {
      errs.username = 'El nombre de usuario es obligatorio.';
    } else if (form.username.trim().length < 3) {
      errs.username = 'Mínimo 3 caracteres.';
    } else if (form.username.trim().length > 20) {
      errs.username = 'Máximo 20 caracteres.';
    } else if (!/^[a-zA-Z0-9_]+$/.test(form.username.trim())) {
      errs.username = 'Solo letras, números y guión bajo (_).';
    }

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

    if (!form.confirmPassword) {
      errs.confirmPassword = 'Confirma tu contraseña.';
    } else if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Las contraseñas no coinciden.';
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
      await register(form.username.trim(), form.email.trim(), form.password);
      addToast('¡Cuenta creada! Bienvenido al Mundial 2026 🏆', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        'No se pudo crear la cuenta. Intenta de nuevo.';
      setServerError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  /* ── Password strength indicator ── */
  const getPasswordStrength = (pwd) => {
    if (!pwd) return null;
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;
    if (score <= 1) return { label: 'Débil', color: 'var(--accent-red)', pct: 25 };
    if (score === 2) return { label: 'Regular', color: '#f59e0b', pct: 55 };
    if (score === 3) return { label: 'Buena', color: '#3b82f6', pct: 78 };
    return { label: 'Fuerte', color: 'var(--accent-green)', pct: 100 };
  };

  const pwdStrength = getPasswordStrength(form.password);

  /* ── Render ── */
  return (
    <div className="auth-page">
      <div className="auth-container" style={{ maxWidth: '480px' }}>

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
          {/* Green top accent bar */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '3px',
            background: 'var(--gradient-green)',
          }} />

          <h2 style={{
            fontSize: '1.2rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '0.35rem',
            marginTop: '0.5rem',
          }}>
            Crear Cuenta
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Únete a miles de fanáticos del fútbol
          </p>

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
              animation: 'regFadeIn 0.25s ease',
            }}>
              <span style={{ fontSize: '1rem' }}>⚠️</span>
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* Username */}
            <div className="form-group">
              <label className="form-label" htmlFor="reg-username">
                Nombre de usuario
              </label>
              <input
                id="reg-username"
                className="form-input"
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="futbolero99"
                autoComplete="username"
                disabled={loading}
                maxLength={20}
                style={errors.username ? { borderColor: 'var(--accent-red)', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' } : {}}
              />
              {errors.username ? (
                <span className="form-error">⚠ {errors.username}</span>
              ) : form.username.trim().length > 0 ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>
                  ✓ {20 - form.username.trim().length} caracteres restantes
                </span>
              ) : null}
            </div>

            {/* Email */}
            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Correo electrónico
              </label>
              <input
                id="reg-email"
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

            {/* Password */}
            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Contraseña
              </label>
              <input
                id="reg-password"
                className="form-input"
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={loading}
                style={errors.password ? { borderColor: 'var(--accent-red)', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' } : {}}
              />
              {errors.password && (
                <span className="form-error">⚠ {errors.password}</span>
              )}
              {/* Password strength bar */}
              {pwdStrength && !errors.password && (
                <div style={{ marginTop: '0.35rem' }}>
                  <div style={{
                    height: '4px',
                    borderRadius: '2px',
                    background: 'var(--border-color)',
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%',
                      width: `${pwdStrength.pct}%`,
                      background: pwdStrength.color,
                      borderRadius: '2px',
                      transition: 'width 0.3s ease, background 0.3s ease',
                    }} />
                  </div>
                  <span style={{ fontSize: '0.72rem', color: pwdStrength.color, marginTop: '0.2rem', display: 'block' }}>
                    Contraseña {pwdStrength.label}
                  </span>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label" htmlFor="reg-confirm">
                Confirmar contraseña
              </label>
              <input
                id="reg-confirm"
                className="form-input"
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={loading}
                style={
                  errors.confirmPassword
                    ? { borderColor: 'var(--accent-red)', boxShadow: '0 0 0 3px rgba(239,68,68,0.1)' }
                    : form.confirmPassword && form.password === form.confirmPassword
                    ? { borderColor: 'var(--accent-green)', boxShadow: '0 0 0 3px rgba(16,185,129,0.1)' }
                    : {}
                }
              />
              {errors.confirmPassword ? (
                <span className="form-error">⚠ {errors.confirmPassword}</span>
              ) : form.confirmPassword && form.password === form.confirmPassword ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>✓ Las contraseñas coinciden</span>
              ) : null}
            </div>

            {/* ── Scoring rules motivational block ── */}
            <div style={{
              background: 'rgba(16, 185, 129, 0.05)',
              border: '1px solid rgba(16, 185, 129, 0.15)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              marginBottom: '1.5rem',
            }}>
              <p style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--accent-green)',
                marginBottom: '0.625rem',
              }}>
                ⚡ Así funcionan los puntos
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {SCORING_RULES.map((rule) => (
                  <div
                    key={rule.pts}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      fontSize: '0.78rem',
                    }}
                  >
                    <span style={{
                      minWidth: '32px',
                      height: '22px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'var(--radius-full)',
                      background: rule.pts > 0 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255,255,255,0.05)',
                      color: rule.pts > 0 ? 'var(--accent-gold)' : 'var(--text-muted)',
                      fontWeight: 800,
                      fontSize: '0.72rem',
                      fontFamily: "'Outfit', sans-serif",
                    }}>
                      {rule.pts > 0 ? `+${rule.pts}` : '0'}
                    </span>
                    <span style={{ fontSize: '1rem' }}>{rule.icon}</span>
                    <span style={{ color: 'var(--text-secondary)', lineHeight: 1.3 }}>{rule.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="btn btn-green"
              disabled={loading}
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '0.875rem 1.25rem',
                fontSize: '0.95rem',
                letterSpacing: '0.02em',
              }}
            >
              {loading ? (
                <>
                  <span style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'regSpin 0.7s linear infinite',
                    flexShrink: 0,
                  }} />
                  Creando cuenta…
                </>
              ) : (
                <>🏆 Unirme al Mundial</>
              )}
            </button>
          </form>
        </div>

        {/* ═══ Footer ═══ */}
        <div className="auth-footer">
          ¿Ya tienes cuenta?{' '}
          <a
            onClick={() => navigate('/login')}
            style={{ cursor: 'pointer' }}
          >
            Inicia sesión →
          </a>
        </div>
      </div>

      <style>{`
        @keyframes regSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes regFadeIn {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
