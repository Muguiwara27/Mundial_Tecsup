import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomsAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* ── helpers ── */
function RoomCard({ room, currentUserId, onEnter }) {
  const isMember = room.is_member;

  return (
    <div className="room-card" onClick={() => onEnter(room.id)}>
      <div className="room-card-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <h3 className="room-name" style={{ margin: 0 }}>{room.name}</h3>
            {room.is_public ? (
              <span className="public-badge">🌐 Pública</span>
            ) : (
              <span className="private-badge">🔒 Privada</span>
            )}
          </div>
          {room.description && (
            <p className="room-desc">{room.description}</p>
          )}
        </div>
      </div>

      <div className="room-meta">
        <span>👥 {room.member_count} {room.member_count === 1 ? 'miembro' : 'miembros'}</span>
        <span>👑 {room.creator_username || 'Desconocido'}</span>
        {isMember && (
          <span style={{ marginLeft: 'auto', color: 'var(--accent-green)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            ✓ Miembro
          </span>
        )}
      </div>

      {isMember && room.invite_code && (
        <div
          style={{
            marginTop: '0.875rem',
            padding: '0.5rem 0.75rem',
            background: 'rgba(245,158,11,0.06)',
            border: '1px solid rgba(245,158,11,0.15)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.75rem',
          }}
          onClick={e => e.stopPropagation()}
        >
          <span style={{ color: 'var(--text-muted)' }}>🔗 Código:</span>
          <span style={{ fontFamily: 'Outfit', fontWeight: 800, letterSpacing: '0.1em', color: 'var(--accent-gold)' }}>
            {room.invite_code}
          </span>
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <button
          className="btn btn-primary btn-sm"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={e => { e.stopPropagation(); onEnter(room.id); }}
        >
          {isMember ? '🚀 Ver Sala' : '👁️ Ver Sala'}
        </button>
      </div>
    </div>
  );
}

/* ── Create Room Modal ── */
function CreateRoomModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ name: '', description: '', is_public: true });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.name.trim()) return addToast('El nombre de la sala es requerido', 'error');
    setLoading(true);
    try {
      await onCreate(form);
      onClose();
    } catch (err) {
      addToast(err.response?.data?.message || 'Error al crear la sala', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">🏟️ Crear nueva sala</span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Nombre de la sala *</label>
            <input
              className="form-input"
              placeholder="Ej: Liga de amigos 2026"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              maxLength={60}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label">Descripción</label>
            <textarea
              className="form-textarea"
              placeholder="Describe tu sala (opcional)"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={3}
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Visibilidad</label>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {[
                { value: true, icon: '🌐', label: 'Pública', sub: 'Cualquiera puede unirse' },
                { value: false, icon: '🔒', label: 'Privada', sub: 'Solo con código de invitación' },
              ].map(opt => (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, is_public: opt.value }))}
                  style={{
                    flex: 1,
                    padding: '0.875rem',
                    borderRadius: 'var(--radius-md)',
                    border: `2px solid ${form.is_public === opt.value ? 'var(--accent-gold)' : 'var(--border-color)'}`,
                    background: form.is_public === opt.value ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.03)',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'var(--transition)',
                  }}
                >
                  <div style={{ fontSize: '1.4rem', marginBottom: '0.25rem' }}>{opt.icon}</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: form.is_public === opt.value ? 'var(--accent-gold)' : 'var(--text-primary)' }}>
                    {opt.label}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
              {loading ? '⏳ Creando...' : '✨ Crear Sala'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Join Room Modal ── */
function JoinRoomModal({ onClose, onJoin }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async e => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return addToast('Introduce un código de invitación', 'error');
    setLoading(true);
    try {
      await onJoin(trimmed);
      onClose();
    } catch (err) {
      addToast(err.response?.data?.message || 'Código inválido o ya eres miembro', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">🔗 Unirme con código</span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
          Introduce el código de invitación que te compartió el creador de la sala.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Código de invitación</label>
            <input
              className="form-input"
              placeholder="Ej: WC2026ABC"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              style={{ fontFamily: 'Outfit', fontSize: '1.1rem', letterSpacing: '0.15em', fontWeight: 700, textAlign: 'center' }}
              autoFocus
              maxLength={20}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-green" style={{ flex: 1 }} disabled={loading}>
              {loading ? '⏳ Uniéndome...' : '🚀 Unirme'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════ */
export default function Rooms() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('mine');
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await roomsAPI.getAll();
      setRooms(Array.isArray(data) ? data : data.rooms || []);
    } catch {
      addToast('Error al cargar las salas', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);

  const handleCreate = async formData => {
    const { data } = await roomsAPI.create(formData);
    addToast('¡Sala creada exitosamente! 🎉', 'success');
    await fetchRooms();
    const roomId = data.room?.id || data.id;
    if (roomId) navigate(`/rooms/${roomId}`);
  };

  const handleJoin = async code => {
    const { data } = await roomsAPI.join(code);
    addToast('¡Te has unido a la sala! 🚀', 'success');
    const roomId = data.room?.id || data.id;
    await fetchRooms();
    if (roomId) navigate(`/rooms/${roomId}`);
  };

  const myRooms = rooms.filter(r => r.is_member);
  const publicRooms = rooms.filter(r => r.is_public && !r.is_member);
  const displayed = activeTab === 'mine' ? myRooms : publicRooms;

  return (
    <div>
      {/* ── Page header ── */}
      <div className="page-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title">Salas de Predicción 🏟️</h1>
          <p className="page-subtitle">Compite con amigos en salas privadas o únete a salas públicas</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => setShowJoin(true)}>
            🔗 Unirme con Código
          </button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            ✨ Crear Sala
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-icon">🏟️</div>
          <div className="stat-value">{myRooms.length}</div>
          <div className="stat-label">Mis Salas</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🌐</div>
          <div className="stat-value">{rooms.filter(r => r.is_public).length}</div>
          <div className="stat-label">Salas Públicas</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-value">{myRooms.reduce((s, r) => s + (r.member_count || 0), 0)}</div>
          <div className="stat-label">Total Miembros</div>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="filter-tabs">
        <button
          className={`filter-tab ${activeTab === 'mine' ? 'active' : ''}`}
          onClick={() => setActiveTab('mine')}
        >
          🏠 Mis Salas ({myRooms.length})
        </button>
        <button
          className={`filter-tab ${activeTab === 'public' ? 'active' : ''}`}
          onClick={() => setActiveTab('public')}
        >
          🌐 Públicas ({publicRooms.length})
        </button>
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem 0' }}>
          <div className="spinner" />
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Cargando salas...</p>
        </div>
      ) : displayed.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">{activeTab === 'mine' ? '🏟️' : '🌐'}</div>
          <h3>{activeTab === 'mine' ? 'No perteneces a ninguna sala aún' : 'No hay salas públicas disponibles'}</h3>
          <p>{activeTab === 'mine'
            ? 'Crea una nueva sala o únete con un código de invitación'
            : 'Sé el primero en crear una sala pública'}</p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1.5rem' }}>
            <button className="btn btn-secondary" onClick={() => setShowJoin(true)}>🔗 Unirme con Código</button>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>✨ Crear Sala</button>
          </div>
        </div>
      ) : (
        <div className="rooms-grid">
          {displayed.map(room => (
            <RoomCard
              key={room.id}
              room={room}
              currentUserId={user?.id}
              onEnter={id => navigate(`/rooms/${id}`)}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateRoomModal
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />
      )}
      {showJoin && (
        <JoinRoomModal
          onClose={() => setShowJoin(false)}
          onJoin={handleJoin}
        />
      )}
    </div>
  );
}
