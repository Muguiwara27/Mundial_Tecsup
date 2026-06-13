import { useState, useEffect, useCallback } from 'react';
import { matchesAPI, predictionsAPI, aiAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* ── helpers ── */
const GROUPS = ['A','B','C','D','E','F','G','H','I','J','K','L'];

const STATUS_TABS = [
  { key: 'all',       label: 'Todos' },
  { key: 'scheduled', label: 'Programados' },
  { key: 'live',      label: '🔴 En Vivo' },
  { key: 'finished',  label: 'Finalizados' },
];

const FLAG_MAP = {
  'México': '🇲🇽', 'Mexico': '🇲🇽',
  'Argentina': '🇦🇷',
  'Brasil': '🇧🇷', 'Brazil': '🇧🇷',
  'España': '🇪🇸', 'Spain': '🇪🇸',
  'Alemania': '🇩🇪', 'Germany': '🇩🇪',
  'Francia': '🇫🇷', 'France': '🇫🇷',
  'Inglaterra': '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'Estados Unidos': '🇺🇸', 'USA': '🇺🇸', 'United States': '🇺🇸',
  'Canadá': '🇨🇦', 'Canada': '🇨🇦',
  'Portugal': '🇵🇹',
  'Países Bajos': '🇳🇱', 'Netherlands': '🇳🇱',
  'Bélgica': '🇧🇪', 'Belgium': '🇧🇪',
  'Uruguay': '🇺🇾',
  'Colombia': '🇨🇴',
  'Chile': '🇨🇱',
  'Ecuador': '🇪🇨',
  'Perú': '🇵🇪', 'Peru': '🇵🇪',
  'Japón': '🇯🇵', 'Japan': '🇯🇵',
  'Corea del Sur': '🇰🇷', 'South Korea': '🇰🇷',
  'Marruecos': '🇲🇦', 'Morocco': '🇲🇦',
  'Senegal': '🇸🇳',
  'Ghana': '🇬🇭',
  'Croacia': '🇭🇷', 'Croatia': '🇭🇷',
  'Serbia': '🇷🇸',
  'Polonia': '🇵🇱', 'Poland': '🇵🇱',
  'Australia': '🇦🇺',
  'Arabia Saudí': '🇸🇦', 'Saudi Arabia': '🇸🇦',
  'Qatar': '🇶🇦',
  'Irán': '🇮🇷', 'Iran': '🇮🇷',
};

function getFlag(name) {
  return (name && FLAG_MAP[name]) ? FLAG_MAP[name] : '🏳️';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-MX', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).replace(',', '');
  } catch {
    return dateStr;
  }
}

function StatusBadge({ status }) {
  const map = {
    scheduled: { cls: 'badge-scheduled', label: 'Programado' },
    live:      { cls: 'badge-live',      label: '🔴 En Vivo' },
    finished:  { cls: 'badge-finished',  label: 'Finalizado' },
  };
  const entry = map[status] || map.scheduled;
  return <span className={`match-badge ${entry.cls}`}>{entry.label}</span>;
}

/* ── AI Panel ── */
function AIPanel({ matchId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    aiAPI.matchAnalysis(matchId)
      .then(r => setData(r.data))
      .catch(() => setErr('No se pudo cargar el análisis de IA.'))
      .finally(() => setLoading(false));
  }, [matchId]);

  return (
    <div className="ai-panel">
      <div className="ai-header" style={{ justifyContent: 'space-between' }}>
        <span>🧠 Análisis IA</span>
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1rem' }}
        >
          ✕
        </button>
      </div>

      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem 0' }}>
          <div className="spinner" style={{ width: 24, height: 24, margin: 0 }} />
        </div>
      )}
      {err && <p className="ai-insight" style={{ color: 'var(--accent-red)' }}>{err}</p>}

      {!loading && data && (
        <>
          {data.analysis && <p className="ai-insight">{data.analysis}</p>}
          {data.prediction && (
            <p className="ai-insight">
              <strong style={{ color: 'var(--accent-purple)' }}>Predicción IA:</strong> {data.prediction}
            </p>
          )}
          {Array.isArray(data.key_factors) && data.key_factors.length > 0 && (
            <ul style={{ paddingLeft: '1.1rem', marginTop: '0.5rem' }}>
              {data.key_factors.map((f, i) => (
                <li key={i} className="ai-insight" style={{ marginBottom: '0.2rem' }}>
                  • {f}
                </li>
              ))}
            </ul>
          )}
          {data.confidence != null && (
            <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Confianza:</span>
              <div className="progress-bar" style={{ flex: 1 }}>
                <div className="progress-fill" style={{ width: `${data.confidence}%` }} />
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--accent-purple)', fontWeight: 700 }}>
                {data.confidence}%
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ── Admin score form ── */
function AdminScoreForm({ match, onUpdated }) {
  const [home, setHome] = useState(match.home_score != null ? match.home_score : 0);
  const [away, setAway] = useState(match.away_score != null ? match.away_score : 0);
  const [status, setStatus] = useState(match.status || 'scheduled');
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const handleSave = async () => {
    setSaving(true);
    try {
      await matchesAPI.updateScore(match.id, {
        home_score: Number(home),
        away_score: Number(away),
        status,
      });
      addToast('Marcador actualizado ✅', 'success');
      onUpdated();
    } catch {
      addToast('Error al actualizar marcador', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-score-form" style={{ marginTop: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
      <span style={{
        fontSize: '0.7rem', color: 'var(--accent-gold)', fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0,
      }}>
        ⚙️ Admin
      </span>
      <input
        type="number" min="0" value={home}
        onChange={e => setHome(e.target.value)}
        className="pred-input"
        style={{ width: 44 }}
      />
      <span className="pred-sep">-</span>
      <input
        type="number" min="0" value={away}
        onChange={e => setAway(e.target.value)}
        className="pred-input"
        style={{ width: 44 }}
      />
      <select
        value={status}
        onChange={e => setStatus(e.target.value)}
        className="form-select"
        style={{ padding: '0.3rem 0.5rem', fontSize: '0.75rem', width: 'auto', flex: 1, minWidth: 100 }}
      >
        <option value="scheduled">Programado</option>
        <option value="live">En Vivo</option>
        <option value="finished">Finalizado</option>
      </select>
      <button
        className="btn btn-primary btn-sm"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? '...' : 'Guardar'}
      </button>
    </div>
  );
}

/* ── Prediction display (after match or already predicted) ── */
function PredResult({ pred, match }) {
  if (!pred) return null;
  const pts = pred.points_earned != null ? pred.points_earned : null;
  return (
    <div
      className="prediction-row"
      style={{ borderColor: 'rgba(245,158,11,0.25)', background: 'rgba(245,158,11,0.04)' }}
    >
      <span className="pred-label">🎯 Tu predicción</span>
      <div className="pred-inputs">
        <span style={{
          fontSize: '1.1rem', fontWeight: 800,
          fontFamily: 'Outfit', color: 'var(--accent-gold)',
        }}>
          {pred.home_score}
        </span>
        <span className="pred-sep">-</span>
        <span style={{
          fontSize: '1.1rem', fontWeight: 800,
          fontFamily: 'Outfit', color: 'var(--accent-gold)',
        }}>
          {pred.away_score}
        </span>
      </div>
      {match.status === 'finished' && pts != null && (
        <div className="pred-result">
          <span
            className="pred-points"
            style={pts === 0 ? {
              background: 'rgba(239,68,68,0.12)',
              color: 'var(--accent-red)',
              borderColor: 'rgba(239,68,68,0.2)',
            } : {}}
          >
            {pts > 0 ? `+${pts} pts` : '0 pts'}
          </span>
        </div>
      )}
    </div>
  );
}

/* ── Prediction input form (scheduled only, no prediction yet) ── */
function PredInput({ match, onSaved }) {
  const [home, setHome] = useState('');
  const [away, setAway] = useState('');
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const handleSave = async () => {
    if (home === '' || away === '') {
      addToast('Ingresa ambos marcadores', 'error');
      return;
    }
    setSaving(true);
    try {
      await predictionsAPI.submit({
        match_id: match.id,
        home_score: Number(home),
        away_score: Number(away),
      });
      addToast('¡Predicción guardada! 🎯', 'success');
      onSaved();
    } catch (e) {
      const msg = e.response?.data?.error || 'Error al guardar predicción';
      addToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="prediction-row">
      <span className="pred-label">🎯 Predecir</span>
      <div className="pred-inputs">
        <input
          type="number" min="0" max="99"
          className="pred-input"
          placeholder="0"
          value={home}
          onChange={e => setHome(e.target.value)}
        />
        <span className="pred-sep">-</span>
        <input
          type="number" min="0" max="99"
          className="pred-input"
          placeholder="0"
          value={away}
          onChange={e => setAway(e.target.value)}
        />
      </div>
      <button
        className="btn btn-primary btn-sm"
        onClick={handleSave}
        disabled={saving}
        style={{ marginLeft: 'auto' }}
      >
        {saving ? '...' : 'Guardar'}
      </button>
    </div>
  );
}

/* ── Single Match Card ── */
function MatchCard({ match, myPred, isAdmin, onRefresh }) {
  const [showAI, setShowAI] = useState(false);
  const isFinished  = match.status === 'finished';
  const isScheduled = match.status === 'scheduled';

  return (
    <div className={`match-card ${isFinished ? 'finished' : ''}`}>
      {/* Header row */}
      <div className="match-header">
        <StatusBadge status={match.status} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {match.group && <span className="chip">Grupo {match.group}</span>}
          <button
            title="Análisis IA"
            onClick={() => setShowAI(v => !v)}
            style={{
              background: showAI ? 'rgba(139,92,246,0.2)' : 'transparent',
              border: `1px solid ${showAI ? 'rgba(139,92,246,0.4)' : 'var(--border-color)'}`,
              borderRadius: 'var(--radius-md)',
              color: showAI ? 'var(--accent-purple)' : 'var(--text-muted)',
              cursor: 'pointer', padding: '0.25rem 0.6rem',
              fontSize: '0.85rem', fontFamily: 'inherit',
              transition: 'var(--transition)',
            }}
          >
            🧠
          </button>
        </div>
      </div>

      {/* Teams + score */}
      <div className="match-teams">
        <div className="team">
          <div className="team-flag">{getFlag(match.home_team)}</div>
          <div className="team-name">{match.home_team || 'Local'}</div>
        </div>

        <div>
          {(match.status === 'finished' || match.status === 'live') ? (
            <div className="match-score">
              <span>{match.home_score != null ? match.home_score : 0}</span>
              <span className="score-sep">-</span>
              <span>{match.away_score != null ? match.away_score : 0}</span>
            </div>
          ) : (
            <div className="match-vs">vs</div>
          )}
        </div>

        <div className="team">
          <div className="team-flag">{getFlag(match.away_team)}</div>
          <div className="team-name">{match.away_team || 'Visitante'}</div>
        </div>
      </div>

      {/* Meta */}
      <div className="match-meta">
        <span>📅 {formatDate(match.match_date || match.date)}</span>
        {(match.venue || match.city) && (
          <span>📍 {[match.venue, match.city].filter(Boolean).join(', ')}</span>
        )}
        {match.round && (
          <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>{match.round}</span>
        )}
      </div>

      {/* Prediction / result */}
      {isScheduled && !myPred && (
        <PredInput match={match} onSaved={onRefresh} />
      )}
      {myPred && (
        <PredResult pred={myPred} match={match} />
      )}

      {/* AI panel */}
      {showAI && (
        <AIPanel matchId={match.id} onClose={() => setShowAI(false)} />
      )}

      {/* Admin form */}
      {isAdmin && (
        <AdminScoreForm match={match} onUpdated={onRefresh} />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   MAIN PAGE EXPORT
═══════════════════════════════════════════════ */
export default function Matches() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [matches, setMatches]            = useState([]);
  const [myPreds, setMyPreds]            = useState([]);
  const [loading, setLoading]            = useState(true);
  const [statusFilter, setStatusFilter]  = useState('all');
  const [groupFilter, setGroupFilter]    = useState('all');
  const [search, setSearch]              = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, pRes] = await Promise.all([
        matchesAPI.getAll(),
        predictionsAPI.getMy(),
      ]);
      setMatches(mRes.data?.matches || mRes.data || []);
      setMyPreds(pRes.data?.predictions || pRes.data || []);
    } catch {
      addToast('Error cargando partidos', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* predMap: matchId -> prediction */
  const predMap = myPreds.reduce((acc, p) => {
    acc[p.match_id] = p;
    return acc;
  }, {});

  /* Filter */
  const filtered = matches.filter(m => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (groupFilter !== 'all' && (m.group || '').toUpperCase() !== groupFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        m.home_team?.toLowerCase().includes(q) ||
        m.away_team?.toLowerCase().includes(q) ||
        m.venue?.toLowerCase().includes(q) ||
        m.city?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const countStatus = s => matches.filter(m => m.status === s).length;

  return (
    <div>
      {/* ── Page Header ── */}
      <div
        className="page-header"
        style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}
      >
        <div>
          <h1 className="page-title">Partidos del Mundial ⚽</h1>
          <p className="page-subtitle">
            {matches.length} partidos totales &nbsp;·&nbsp;
            <span style={{ color: 'var(--accent-red)' }}>{countStatus('live')} en vivo</span> &nbsp;·&nbsp;
            {countStatus('scheduled')} próximos
          </p>
        </div>

        {/* Search */}
        <div style={{ position: 'relative' }}>
          <span style={{
            position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)',
            color: 'var(--text-muted)', fontSize: '0.85rem', pointerEvents: 'none',
          }}>
            🔍
          </span>
          <input
            className="form-input"
            style={{ paddingLeft: '2.25rem', width: 230 }}
            placeholder="Buscar equipo o ciudad..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* ── Filter Tabs ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div className="filter-tabs" style={{ marginBottom: 0, flex: 1 }}>
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              className={`filter-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              {tab.label}
              {tab.key !== 'all' && (
                <span style={{
                  marginLeft: '0.4rem', fontSize: '0.65rem', opacity: 0.75,
                  background: statusFilter === tab.key ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.08)',
                  padding: '0.1rem 0.4rem', borderRadius: '999px',
                }}>
                  {countStatus(tab.key)}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Group selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>
            Grupo:
          </span>
          <select
            className="form-select"
            value={groupFilter}
            onChange={e => setGroupFilter(e.target.value)}
            style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem', width: 'auto' }}
          >
            <option value="all">Todos</option>
            {GROUPS.map(g => (
              <option key={g} value={g}>Grupo {g}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Matches ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem 0' }}>
          <div className="spinner" />
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '1rem' }}>
            Cargando partidos...
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">⚽</div>
          <h3>Sin partidos</h3>
          <p>No hay partidos que coincidan con los filtros seleccionados.</p>
          <button
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '1.25rem' }}
            onClick={() => {
              setStatusFilter('all');
              setGroupFilter('all');
              setSearch('');
            }}
          >
            Quitar filtros
          </button>
        </div>
      ) : (
        <>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            Mostrando{' '}
            <strong style={{ color: 'var(--text-secondary)' }}>{filtered.length}</strong>{' '}
            partido{filtered.length !== 1 ? 's' : ''}
          </p>
          <div className="matches-grid">
            {filtered.map(match => (
              <MatchCard
                key={match.id}
                match={match}
                myPred={predMap[match.id] || null}
                isAdmin={isAdmin}
                onRefresh={fetchData}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
