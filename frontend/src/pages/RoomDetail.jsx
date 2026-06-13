import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { roomsAPI, leaderboardAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* ─── Avatar helper ─── */
function Avatar({ username, color, size = 36, fontSize = '0.875rem' }) {
  const initials = username?.slice(0, 2).toUpperCase() || '??';
  return (
    <div
      className="user-avatar"
      style={{
        width: size,
        height: size,
        fontSize,
        background: color || '#6366f1',
        color: 'white',
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

/* ─── Rank badge ─── */
function RankBadge({ rank }) {
  const cls = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
  const emoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;
  return (
    <div className={`rank-badge ${cls}`}>
      {emoji || rank}
    </div>
  );
}

/* ─── Podium ─── */
function Podium({ entries }) {
  if (!entries || entries.length === 0) return null;
  const [first, second, third] = entries;
  const order = [second, first, third].filter(Boolean);

  return (
    <div className="podium" style={{ marginBottom: '2.5rem', gap: '1rem', alignItems: 'flex-end', padding: '1rem 0' }}>
      {order.map((entry, i) => {
        const rank = entry.rank || (entry === first ? 1 : entry === second ? 2 : 3);
        const podiumClass = `podium-${rank}`;
        const blockHeight = rank === 1 ? 90 : rank === 2 ? 65 : 50;
        const avatarSize = rank === 1 ? 60 : rank === 2 ? 48 : 44;
        const blockBg = rank === 1
          ? 'var(--gradient-gold)'
          : rank === 2
          ? 'linear-gradient(135deg, #94a3b8, #cbd5e1)'
          : 'linear-gradient(135deg, #cd7c3a, #d97706)';

        return (
          <div
            key={entry.user_id || entry.id}
            className={`podium-item ${podiumClass}`}
            style={{ flex: rank === 1 ? '0 0 110px' : '0 0 95px' }}
          >
            {rank === 1 && (
              <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>👑</div>
            )}
            <Avatar
              username={entry.username}
              color={entry.avatar_color}
              size={avatarSize}
              fontSize={rank === 1 ? '1.1rem' : '0.875rem'}
            />
            <div className="podium-name" style={{ maxWidth: rank === 1 ? '110px' : '95px' }}>
              {entry.username}
            </div>
            <div className="podium-pts">{entry.room_points ?? entry.total_points ?? 0} pts</div>
            <div
              className="podium-block"
              style={{
                width: rank === 1 ? 90 : 75,
                height: blockHeight,
                background: blockBg,
                borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem',
                fontWeight: 900,
                color: rank === 1 ? '#1a0e00' : 'white',
              }}
            >
              {rank === 1 ? '🏆' : rank === 2 ? '🥈' : '🥉'}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Leave confirm modal ─── */
function LeaveModal({ roomName, onConfirm, onClose, loading }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">⚠️ Abandonar sala</span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
          ¿Estás seguro de que deseas abandonar la sala <strong style={{ color: 'var(--text-primary)' }}>{roomName}</strong>?
          Perderás tu posición en el ranking de esta sala.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-danger" style={{ flex: 1 }} onClick={onConfirm} disabled={loading}>
            {loading ? '⏳ Abandonando...' : '🚪 Abandonar'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════ */
export default function RoomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [room, setRoom] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [isMember, setIsMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('leaderboard');
  const [copied, setCopied] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [leaveLoading, setLeaveLoading] = useState(false);

  const fetchRoom = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await roomsAPI.getOne(id);
      setRoom(data.room || data);
      setIsMember(data.is_member ?? true);

      // Fetch leaderboard
      try {
        const lb = await leaderboardAPI.room(id);
        setLeaderboard(Array.isArray(lb.data) ? lb.data : lb.data?.leaderboard || []);
      } catch {
        // leaderboard might be embedded in room data
        setLeaderboard(data.leaderboard || []);
      }
    } catch {
      addToast('Error al cargar la sala', 'error');
      navigate('/rooms');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, addToast]);

  useEffect(() => { fetchRoom(); }, [fetchRoom]);

  const handleCopy = () => {
    if (room?.invite_code) {
      navigator.clipboard.writeText(room.invite_code).then(() => {
        setCopied(true);
        addToast('¡Código copiado al portapapeles! 📋', 'success');
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const handleLeave = async () => {
    setLeaveLoading(true);
    try {
      await roomsAPI.leave(id);
      addToast('Has abandonado la sala', 'info');
      navigate('/rooms');
    } catch (err) {
      addToast(err.response?.data?.message || 'Error al abandonar la sala', 'error');
    } finally {
      setLeaveLoading(false);
      setShowLeave(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '6rem 0' }}>
        <div className="spinner" />
        <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Cargando sala...</p>
      </div>
    );
  }

  if (!room) return null;

  const isCreator = room.creator_id === user?.id || room.creator_username === user?.username;
  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  return (
    <div>
      {/* ── Back button ── */}
      <button
        className="btn btn-secondary btn-sm"
        style={{ marginBottom: '1.5rem' }}
        onClick={() => navigate('/rooms')}
      >
        ← Volver a Salas
      </button>

      {/* ── Room Header ── */}
      <div className="card card-gold" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                🏟️ {room.name}
              </h1>
              {room.is_public ? (
                <span className="public-badge">🌐 Pública</span>
              ) : (
                <span className="private-badge">🔒 Privada</span>
              )}
            </div>
            {room.description && (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                {room.description}
              </p>
            )}
            <div style={{ display: 'flex', gap: '1.25rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
              <span>👥 {room.member_count} {room.member_count === 1 ? 'miembro' : 'miembros'}</span>
              <span>👑 Creador: {room.creator_username}</span>
              <span>📅 {room.created_at ? new Date(room.created_at).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}</span>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexShrink: 0 }}>
            {isMember && !isCreator && (
              <button className="btn btn-danger btn-sm" onClick={() => setShowLeave(true)}>
                🚪 Abandonar
              </button>
            )}
          </div>
        </div>

        {/* Invite code box */}
        {isMember && room.invite_code && (
          <div style={{ marginTop: '1.25rem' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>
              🔗 Código de Invitación
            </div>
            <div className="invite-code-box">
              <span className="invite-code">{room.invite_code}</span>
              <button className="copy-btn" onClick={handleCopy}>
                {copied ? '✓ Copiado' : '📋 Copiar'}
              </button>
            </div>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
              Comparte este código para que otros se unan a tu sala
            </p>
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          🏆 Clasificación
        </button>
        <button
          className={`tab ${activeTab === 'info' ? 'active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          ℹ️ Información
        </button>
      </div>

      {/* ── Leaderboard tab ── */}
      {activeTab === 'leaderboard' && (
        <div>
          {leaderboard.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🏆</div>
              <h3>Sin clasificación aún</h3>
              <p>Las posiciones se actualizan conforme se van terminando los partidos</p>
            </div>
          ) : (
            <>
              {/* Podium */}
              {top3.length >= 2 && <Podium entries={top3} />}

              {/* Full table */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1rem' }}>🏅</span>
                  <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Tabla de posiciones</span>
                </div>
                <div className="table-scroll">
                  <table className="leaderboard-table">
                    <thead>
                      <tr>
                        <th style={{ width: 60 }}>Pos.</th>
                        <th>Jugador</th>
                        <th style={{ textAlign: 'right' }}>Puntos</th>
                        <th style={{ textAlign: 'right' }}>Precisión</th>
                        <th style={{ textAlign: 'right' }}>Racha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((entry, idx) => {
                        const rank = entry.rank || idx + 1;
                        const isMe = entry.user_id === user?.id || entry.username === user?.username;
                        return (
                          <tr key={entry.user_id || idx} className={isMe ? 'my-row' : ''}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <RankBadge rank={rank} />
                                {isMe && (
                                  <span style={{ fontSize: '0.65rem', color: 'var(--accent-gold)', fontWeight: 700 }}>
                                    TÚ
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="user-cell">
                                <Avatar username={entry.username} color={entry.avatar_color} size={32} />
                                <div>
                                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{entry.username}</div>
                                  {entry.predictions_count !== undefined && (
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                      {entry.predictions_count} predicciones
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span className="points-badge">{entry.room_points ?? entry.total_points ?? 0}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span style={{ color: 'var(--accent-green)', fontWeight: 600, fontSize: '0.875rem' }}>
                                {entry.accuracy !== undefined ? `${Math.round(entry.accuracy)}%` : '—'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {(entry.current_streak > 0 || entry.streak > 0) ? (
                                <span className="streak-badge">
                                  🔥 {entry.current_streak ?? entry.streak ?? 0}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Info tab ── */}
      {activeTab === 'info' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div className="card">
            <h3 className="section-title">📋 Detalles de la sala</h3>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {[
                { label: 'Nombre', value: room.name },
                { label: 'Descripción', value: room.description || 'Sin descripción' },
                { label: 'Visibilidad', value: room.is_public ? '🌐 Pública' : '🔒 Privada' },
                { label: 'Miembros', value: `${room.member_count} ${room.member_count === 1 ? 'miembro' : 'miembros'}` },
                { label: 'Creador', value: `👑 ${room.creator_username}` },
                {
                  label: 'Creada el',
                  value: room.created_at
                    ? new Date(room.created_at).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                    : 'N/A',
                },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '0.625rem 0', borderBottom: '1px solid var(--border-color)', gap: '1rem' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', flexShrink: 0 }}>{item.label}</span>
                  <span style={{ color: 'var(--text-primary)', fontSize: '0.875rem', fontWeight: 500, textAlign: 'right' }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {isMember && room.invite_code && (
            <div className="card card-gold">
              <h3 className="section-title">🔗 Invitar amigos</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Comparte este enlace o código para que tus amigos puedan unirse a la sala.
              </p>
              <div className="invite-code-box" style={{ marginBottom: '0.75rem' }}>
                <span className="invite-code">{room.invite_code}</span>
                <button className="copy-btn" onClick={handleCopy}>
                  {copied ? '✓ Copiado' : '📋 Copiar código'}
                </button>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const url = `${window.location.origin}/join/${room.invite_code}`;
                  navigator.clipboard.writeText(url);
                  addToast('¡Enlace de invitación copiado! 🔗', 'success');
                }}
              >
                🔗 Copiar enlace de invitación
              </button>
            </div>
          )}
        </div>
      )}

      {/* Leave modal */}
      {showLeave && (
        <LeaveModal
          roomName={room.name}
          onConfirm={handleLeave}
          onClose={() => setShowLeave(false)}
          loading={leaveLoading}
        />
      )}
    </div>
  );
}
