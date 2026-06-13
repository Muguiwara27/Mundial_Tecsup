import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { roomsAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function JoinRoom() {
  const { code } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState(null);

  /* Redirect to login if not authenticated */
  useEffect(() => {
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(location.pathname)}`, { replace: true });
    }
  }, [user, navigate, location.pathname]);

  /* Validate the invite code */
  useEffect(() => {
    if (!user || !code) return;
    const validate = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await roomsAPI.validateInvite(code);
        setRoom(data.room || data);
      } catch (err) {
        setError(err.response?.data?.message || 'Código de invitación inválido o expirado.');
      } finally {
        setLoading(false);
      }
    };
    validate();
  }, [code, user]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      const { data } = await roomsAPI.join(code);
      addToast(`¡Te has unido a ${room?.name || 'la sala'}! 🎉`, 'success');
      const roomId = data.room?.id || data.id || room?.id;
      navigate(roomId ? `/rooms/${roomId}` : '/rooms', { replace: true });
    } catch (err) {
      addToast(err.response?.data?.message || 'No se pudo unir a la sala', 'error');
    } finally {
      setJoining(false);
    }
  };

  /* Don't render anything until auth is confirmed */
  if (!user) return null;

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
      background: 'var(--gradient-hero)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background decorations */}
      <div style={{
        position: 'absolute',
        width: 500,
        height: 500,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(245,158,11,0.07) 0%, transparent 70%)',
        top: -150,
        right: -100,
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        width: 350,
        height: 350,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(16,185,129,0.05) 0%, transparent 70%)',
        bottom: -100,
        left: -80,
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: 480, position: 'relative', zIndex: 2 }}>
        {/* Header branding */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: 72,
            height: 72,
            background: 'var(--gradient-gold)',
            borderRadius: 'var(--radius-xl)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2rem',
            margin: '0 auto 1rem',
            boxShadow: 'var(--shadow-gold)',
          }}>
            🏟️
          </div>
          <h1 style={{
            fontSize: '1.6rem',
            fontWeight: 900,
            background: 'linear-gradient(135deg, #f1f5f9, #94a3b8)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: '0.25rem',
          }}>
            Invitación a sala
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Mundial 2026 — Predicciones
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(13, 24, 41, 0.92)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem',
          backdropFilter: 'blur(20px)',
          boxShadow: 'var(--shadow-lg)',
        }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
              <div className="spinner" />
              <p style={{ color: 'var(--text-muted)', marginTop: '1rem', fontSize: '0.875rem' }}>
                Verificando código de invitación...
              </p>
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>❌</div>
              <h3 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem', fontSize: '1.1rem' }}>
                Código inválido
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                {error}
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                <button className="btn btn-secondary" onClick={() => navigate('/rooms')}>
                  Ver salas
                </button>
                <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
                  Ir al inicio
                </button>
              </div>
            </div>
          ) : room ? (
            <>
              {/* Invite banner */}
              <div style={{
                background: 'rgba(245,158,11,0.08)',
                border: '1px solid rgba(245,158,11,0.2)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem 1rem',
                marginBottom: '1.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                fontSize: '0.85rem',
                color: 'var(--text-secondary)',
              }}>
                <span style={{ fontSize: '1.1rem' }}>👋</span>
                <span>Has sido invitado a unirte a una sala de predicciones</span>
              </div>

              {/* Room preview card */}
              <div style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.5rem',
                marginBottom: '1.5rem',
              }}>
                {/* Room name & badge */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    🏟️ {room.name}
                  </h2>
                  {room.is_public ? (
                    <span className="public-badge">🌐 Pública</span>
                  ) : (
                    <span className="private-badge">🔒 Privada</span>
                  )}
                </div>

                {room.description && (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem', lineHeight: 1.5 }}>
                    {room.description}
                  </p>
                )}

                {/* Room stats */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '0.75rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--border-color)',
                }}>
                  {[
                    { icon: '👥', value: room.member_count ?? 0, label: 'Miembros' },
                    { icon: '👑', value: room.creator_username || '—', label: 'Creador' },
                    { icon: '📅', value: room.created_at ? new Date(room.created_at).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }) : '—', label: 'Creada' },
                  ].map(item => (
                    <div key={item.label} style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.2rem', marginBottom: '0.2rem' }}>{item.icon}</div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.value}
                      </div>
                      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Invite code display */}
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.4rem' }}>
                  Código de invitación
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid rgba(245,158,11,0.2)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.625rem 1rem',
                }}>
                  <span style={{
                    fontFamily: 'Outfit, monospace',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    letterSpacing: '0.15em',
                    background: 'var(--gradient-gold)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    flex: 1,
                  }}>
                    {code}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-full)', padding: '0.15rem 0.5rem', color: 'var(--accent-green)', fontWeight: 600 }}>
                    ✓ Válido
                  </span>
                </div>
              </div>

              {/* Logged in user info */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem 1rem',
                marginBottom: '1.5rem',
                border: '1px solid var(--border-color)',
              }}>
                <div style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: user?.avatar_color || '#6366f1',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  flexShrink: 0,
                }}>
                  {user?.username?.slice(0, 2).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {user?.username}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Unirás como este usuario
                  </div>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
                  {user?.total_points || 0} pts
                </span>
              </div>

              {/* CTA button */}
              <button
                className="btn btn-primary btn-lg"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={handleJoin}
                disabled={joining}
              >
                {joining ? '⏳ Uniéndome...' : '🚀 Unirme a esta sala'}
              </button>

              <button
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'center', marginTop: '0.75rem' }}
                onClick={() => navigate('/rooms')}
              >
                Ver todas las salas
              </button>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          ⚽ Mundial 2026 Predictions
        </p>
      </div>
    </div>
  );
}
