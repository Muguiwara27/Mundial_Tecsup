import { useState, useEffect, useCallback } from 'react';
import { authAPI, predictionsAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* ══════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════ */
function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('es-MX', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('es-MX', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).replace(',', '');
  } catch {
    return dateStr;
  }
}

/* Determina color de avatar basado en username */
function avatarColor(username) {
  const colors = [
    '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
    '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
  ];
  if (!username) return colors[0];
  const idx = username.charCodeAt(0) % colors.length;
  return colors[idx];
}

/* Resultado de predicción vs real */
function resultOutcome(pred, match) {
  if (!match || match.status !== 'finished') return null;
  const predSign = Math.sign(pred.home_score - pred.away_score);
  const realSign = Math.sign((match.home_score ?? 0) - (match.away_score ?? 0));
  if (pred.home_score === match.home_score && pred.away_score === match.away_score) return 'exact';
  if (predSign === realSign) return 'winner';
  return 'miss';
}

const OUTCOME_STYLE = {
  exact:  { label: 'Exacto', color: 'var(--accent-gold)',   bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.25)' },
  winner: { label: 'Ganador', color: 'var(--accent-green)', bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.25)' },
  miss:   { label: 'Fallo',   color: 'var(--accent-red)',   bg: 'rgba(239,68,68,0.1)',    border: 'rgba(239,68,68,0.2)' },
};

/* Scoring rules data */
const SCORING_RULES = [
  {
    pts: '10',
    icon: '🎯',
    title: 'Marcador Exacto',
    desc: 'Aciertas el resultado exacto del partido (ej: 2-1).',
  },
  {
    pts: '6',
    icon: '🏆',
    title: 'Ganador + Diferencia',
    desc: 'Aciertas el ganador y la diferencia de goles, aunque no el marcador exacto.',
  },
  {
    pts: '4',
    icon: '✅',
    title: 'Ganador correcto',
    desc: 'Aciertas el equipo ganador o el empate.',
  },
  {
    pts: '2',
    icon: '⚽',
    title: 'Goles de un equipo',
    desc: 'Aciertas exactamente los goles de al menos un equipo.',
  },
  {
    pts: '0',
    icon: '❌',
    title: 'Sin aciertos',
    desc: 'El resultado no coincide con ninguna de las reglas anteriores.',
  },
];

/* ══════════════════════════════════════════════
   SUB-COMPONENTS
══════════════════════════════════════════════ */

/* Avatar grande con iniciales */
function BigAvatar({ username, size = 80 }) {
  const initials = username ? username.slice(0, 2).toUpperCase() : 'U';
  const bg = avatarColor(username);
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: bg, color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'Outfit', fontWeight: 800,
      fontSize: size * 0.35,
      border: '3px solid rgba(255,255,255,0.12)',
      boxShadow: `0 0 0 4px ${bg}33, 0 8px 24px rgba(0,0,0,0.5)`,
      flexShrink: 0,
    }}>
      {initials}
    </div>
  );
}

/* Progress bar with label */
function AccuracyBar({ value }) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  const color = pct >= 60 ? 'var(--accent-green)' :
                pct >= 35 ? 'var(--accent-gold)' : 'var(--accent-red)';
  return (
    <div style={{ marginTop: '0.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Precisión global</span>
        <span style={{ fontSize: '0.85rem', fontWeight: 700, color }}>{pct}%</span>
      </div>
      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${pct}%`, background: color === 'var(--accent-gold)' ? 'var(--gradient-gold)' : color }}
        />
      </div>
    </div>
  );
}

/* Scoring rules card */
function ScoringRulesCard() {
  return (
    <div className="card" style={{ marginBottom: '2rem' }}>
      <h2 className="section-title">📋 Reglas de Puntuación</h2>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
        Así se calculan tus puntos por cada predicción:
      </p>
      {SCORING_RULES.map((rule, i) => (
        <div key={i} className="rule-item">
          <span className="rule-pts">{rule.pts}</span>
          <div>
            <div className="rule-text">
              <h4>{rule.icon} {rule.title}</h4>
              <p>{rule.desc}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* Prediction history table */
function PredictionTable({ predictions }) {
  if (!predictions.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon">🎯</div>
        <h3>Sin predicciones aún</h3>
        <p>Ve a la sección de Partidos para hacer tu primera predicción.</p>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table className="leaderboard-table" style={{ minWidth: 680 }}>
        <thead>
          <tr>
            <th>Partido</th>
            <th>Fecha</th>
            <th style={{ textAlign: 'center' }}>Tu predicción</th>
            <th style={{ textAlign: 'center' }}>Resultado</th>
            <th style={{ textAlign: 'center' }}>Resultado</th>
            <th style={{ textAlign: 'center' }}>Puntos</th>
          </tr>
        </thead>
        <tbody>
          {predictions.map((pred, i) => {
            const match = pred.match || {};
            const isFinished = match.status === 'finished';
            const outcome = isFinished ? resultOutcome(pred, match) : null;
            const outStyle = outcome ? OUTCOME_STYLE[outcome] : null;
            const pts = pred.points_earned != null ? pred.points_earned : null;

            return (
              <tr key={pred.id || i}>
                {/* Match */}
                <td>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                    {match.home_team || '?'} vs {match.away_team || '?'}
                  </div>
                  {match.group && (
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                      Grupo {match.group}
                    </div>
                  )}
                </td>

                {/* Date */}
                <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {formatDateTime(match.match_date || match.date)}
                </td>

                {/* My prediction */}
                <td style={{ textAlign: 'center' }}>
                  <span style={{
                    fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem',
                    color: 'var(--accent-gold)',
                  }}>
                    {pred.home_score} – {pred.away_score}
                  </span>
                </td>

                {/* Real result */}
                <td style={{ textAlign: 'center' }}>
                  {isFinished ? (
                    <span style={{
                      fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem',
                      color: 'var(--text-primary)',
                    }}>
                      {match.home_score} – {match.away_score}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {match.status === 'live' ? '🔴 En vivo' : 'Pendiente'}
                    </span>
                  )}
                </td>

                {/* Outcome badge */}
                <td style={{ textAlign: 'center' }}>
                  {outStyle ? (
                    <span style={{
                      fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.6rem',
                      borderRadius: '999px', background: outStyle.bg,
                      color: outStyle.color, border: `1px solid ${outStyle.border}`,
                      whiteSpace: 'nowrap',
                    }}>
                      {outStyle.label}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</span>
                  )}
                </td>

                {/* Points */}
                <td style={{ textAlign: 'center' }}>
                  {pts != null ? (
                    <span
                      className="points-badge"
                      style={pts === 0 ? { background: 'none', WebkitTextFillColor: 'var(--text-muted)', fontSize: '0.9rem' } : { fontSize: '1rem' }}
                    >
                      {pts > 0 ? `+${pts}` : '0'}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ══════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════ */
export default function Profile() {
  const { user: authUser, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [profile, setProfile]         = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [sortField, setSortField]     = useState('date');  // 'date' | 'points'
  const [sortDir, setSortDir]         = useState('desc');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, predRes] = await Promise.all([
        authAPI.me(),
        predictionsAPI.getMy(),
      ]);
      setProfile(meRes.data);
      const preds = predRes.data?.predictions || predRes.data || [];
      setPredictions(preds);
    } catch {
      addToast('Error cargando perfil', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchData();
    refreshUser();
  }, [fetchData, refreshUser]);

  /* ── Derived stats ── */
  const user = profile || authUser || {};
  const username    = user.username || 'Usuario';
  const email       = user.email || '';
  const memberSince = user.created_at || user.createdAt || null;
  const totalPoints = user.total_points != null ? user.total_points :
                      predictions.reduce((s, p) => s + (p.points_earned || 0), 0);

  const predsMade       = predictions.length;
  const finishedPreds   = predictions.filter(p => p.match?.status === 'finished' || p.points_earned != null);
  const correctPreds    = finishedPreds.filter(p => (p.points_earned || 0) > 0);
  const accuracy        = finishedPreds.length > 0
                          ? (correctPreds.length / finishedPreds.length) * 100
                          : 0;

  /* streak calculation */
  const sortedFinished = [...finishedPreds].sort((a, b) => {
    const da = new Date(a.match?.match_date || a.created_at || 0);
    const db = new Date(b.match?.match_date || b.created_at || 0);
    return db - da;
  });
  let currentStreak = 0;
  let bestStreak = 0;
  let streak = 0;
  for (const p of sortedFinished.reverse()) {
    if ((p.points_earned || 0) > 0) {
      streak++;
      if (streak > bestStreak) bestStreak = streak;
    } else {
      streak = 0;
    }
  }
  // current streak: from most recent
  for (const p of sortedFinished.reverse()) {
    if ((p.points_earned || 0) > 0) currentStreak++;
    else break;
  }

  /* ── Sort predictions ── */
  const sorted = [...predictions].sort((a, b) => {
    if (sortField === 'points') {
      const diff = (b.points_earned || 0) - (a.points_earned || 0);
      return sortDir === 'desc' ? diff : -diff;
    }
    // date
    const da = new Date(a.match?.match_date || a.created_at || 0);
    const db = new Date(b.match?.match_date || b.created_at || 0);
    return sortDir === 'desc' ? db - da : da - db;
  });

  const toggleSort = (field) => {
    if (sortField === field) setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    else { setSortField(field); setSortDir('desc'); }
  };

  const STATS = [
    { icon: '🏅', value: totalPoints, label: 'Puntos Totales', color: 'var(--accent-gold)' },
    { icon: '🎯', value: predsMade,   label: 'Predicciones',   color: 'var(--accent-blue)' },
    { icon: '📊', value: `${Math.round(accuracy)}%`, label: 'Precisión', color: accuracy >= 60 ? 'var(--accent-green)' : accuracy >= 35 ? 'var(--accent-gold)' : 'var(--accent-red)' },
    { icon: '🔥', value: bestStreak,    label: 'Mejor Racha',    color: 'var(--accent-purple)' },
    { icon: '⚡', value: currentStreak, label: 'Racha Actual',   color: 'var(--accent-green)' },
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '5rem 0' }}>
        <div className="spinner" />
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '1rem' }}>
          Cargando perfil...
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* ── Page Header / Profile Banner ── */}
      <div className="card card-gold" style={{ marginBottom: '2rem', overflow: 'hidden', position: 'relative' }}>
        {/* Decorative circle */}
        <div style={{
          position: 'absolute', top: -60, right: -60,
          width: 200, height: 200, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245,158,11,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <BigAvatar username={username} size={80} />

          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
              <h1 style={{
                fontSize: '1.75rem', fontWeight: 900, fontFamily: 'Outfit',
                background: 'linear-gradient(135deg, #f1f5f9, #94a3b8)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              }}>
                {username}
              </h1>
              {user.role === 'admin' && (
                <span style={{
                  fontSize: '0.65rem', fontWeight: 700, padding: '0.2rem 0.6rem',
                  borderRadius: '999px', background: 'rgba(245,158,11,0.2)',
                  color: 'var(--accent-gold)', border: '1px solid rgba(245,158,11,0.3)',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                }}>
                  Admin
                </span>
              )}
            </div>

            {email && (
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                ✉️ {email}
              </p>
            )}
            {memberSince && (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                📅 Miembro desde {formatDate(memberSince)}
              </p>
            )}
          </div>

          {/* Quick points pill */}
          <div style={{
            padding: '0.75rem 1.5rem',
            background: 'rgba(245,158,11,0.1)',
            border: '1px solid rgba(245,158,11,0.25)',
            borderRadius: 'var(--radius-lg)',
            textAlign: 'center',
          }}>
            <div style={{
              fontSize: '2rem', fontWeight: 900, fontFamily: 'Outfit',
              background: 'var(--gradient-gold)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>
              {totalPoints}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
              puntos totales
            </div>
          </div>
        </div>

        {/* Accuracy bar */}
        <div style={{ marginTop: '1.25rem' }}>
          <AccuracyBar value={accuracy} />
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        {STATS.map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-value" style={{ background: 'none', WebkitTextFillColor: s.color, color: s.color }}>
              {s.value}
            </div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Two column layout: history + rules ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '1.5rem', alignItems: 'start' }}>

        {/* Prediction History */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              📜 Historial de Predicciones
            </h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className={`filter-tab ${sortField === 'date' ? 'active' : ''}`}
                onClick={() => toggleSort('date')}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              >
                Fecha {sortField === 'date' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
              </button>
              <button
                className={`filter-tab ${sortField === 'points' ? 'active' : ''}`}
                onClick={() => toggleSort('points')}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
              >
                Puntos {sortField === 'points' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
              </button>
            </div>
          </div>

          {/* Summary chips */}
          {predictions.length > 0 && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
              <span className="score-chip" style={{ background: 'rgba(16,185,129,0.1)', color: 'var(--accent-green)', border: '1px solid rgba(16,185,129,0.2)' }}>
                ✅ {correctPreds.length} correctas
              </span>
              <span className="score-chip" style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--accent-red)', border: '1px solid rgba(239,68,68,0.2)' }}>
                ❌ {finishedPreds.length - correctPreds.length} fallidas
              </span>
              <span className="score-chip" style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59,130,246,0.2)' }}>
                ⏳ {predictions.length - finishedPreds.length} pendientes
              </span>
            </div>
          )}

          <PredictionTable predictions={sorted} />
        </div>

        {/* Right column: Scoring Rules */}
        <div>
          <ScoringRulesCard />

          {/* Quick-tip card */}
          <div className="card" style={{ background: 'linear-gradient(135deg, rgba(139,92,246,0.08), rgba(59,130,246,0.05))', borderColor: 'rgba(139,92,246,0.2)' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.75rem', color: 'var(--accent-purple)' }}>
              🧠 Consejo IA
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Analiza el historial de partidos recientes y la forma de los equipos antes de predecir.
              El marcador exacto da <strong style={{ color: 'var(--accent-gold)' }}>10 puntos</strong> — ¡vale la pena intentarlo!
            </p>
          </div>
        </div>
      </div>

      {/* ── Responsive fallback for small screens ── */}
      <style>{`
        @media (max-width: 900px) {
          .profile-two-col { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
