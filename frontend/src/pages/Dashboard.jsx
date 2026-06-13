import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { matchesAPI, predictionsAPI, leaderboardAPI, aiAPI } from '../lib/api';

/* ─────────────────────────────────────────
   Helpers
───────────────────────────────────────── */
function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('es-MX', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function useLiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const COUNTRY_FLAGS = {
  'Mexico': '🇲🇽', 'USA': '🇺🇸', 'Canada': '🇨🇦', 'Brazil': '🇧🇷',
  'Argentina': '🇦🇷', 'France': '🇫🇷', 'Germany': '🇩🇪', 'Spain': '🇪🇸',
  'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Portugal': '🇵🇹', 'Netherlands': '🇳🇱', 'Italy': '🇮🇹',
  'Croatia': '🇭🇷', 'Morocco': '🇲🇦', 'Japan': '🇯🇵', 'South Korea': '🇰🇷',
  'Ecuador': '🇪🇨', 'Colombia': '🇨🇴', 'Uruguay': '🇺🇾', 'Chile': '🇨🇱',
  'Belgium': '🇧🇪', 'Poland': '🇵🇱', 'Switzerland': '🇨🇭', 'Denmark': '🇩🇰',
  'Australia': '🇦🇺', 'Senegal': '🇸🇳', 'Ghana': '🇬🇭', 'Cameroon': '🇨🇲',
  'Saudi Arabia': '🇸🇦', 'Iran': '🇮🇷', 'Qatar': '🇶🇦', 'Tunisia': '🇹🇳',
};
const flag = (name) => COUNTRY_FLAGS[name] || '🏳️';

const AVATAR_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444'];
const avatarColor = (str = '') => AVATAR_COLORS[str.charCodeAt(0) % AVATAR_COLORS.length];

/* ─────────────────────────────────────────
   Sub-components
───────────────────────────────────────── */

/** Single stat card */
function StatCard({ icon, value, label, color }) {
  return (
    <div className="stat-card" style={color ? { borderColor: color + '33' } : {}}>
      <div className="stat-icon">{icon}</div>
      <div
        className="stat-value"
        style={color ? {
          background: `linear-gradient(135deg, ${color}, ${color}cc)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        } : {}}
      >
        {value}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

/** Mini match card with inline prediction form */
function UpcomingMatchCard({ match, onPredicted }) {
  const { addToast } = useToast();
  const [predHome, setPredHome] = useState('');
  const [predAway, setPredAway] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(!!match.my_prediction);

  const existingPred = match.my_prediction;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const h = parseInt(predHome, 10);
    const a = parseInt(predAway, 10);
    if (isNaN(h) || isNaN(a) || h < 0 || a < 0) {
      addToast('Ingresa marcadores válidos (números ≥ 0)', 'error');
      return;
    }
    setLoading(true);
    try {
      await predictionsAPI.submit({ match_id: match.id, pred_home: h, pred_away: a });
      addToast('✅ Predicción enviada: ' + match.home_team + ' ' + h + ' – ' + a + ' ' + match.away_team, 'success');
      setSubmitted(true);
      onPredicted?.();
    } catch (err) {
      const msg = err.response?.data?.detail || 'Error al enviar predicción';
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="match-card">
      <div className="match-header">
        <span className="match-badge badge-scheduled">⏰ Programado</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          📅 {formatDateTime(match.match_date)}
        </span>
      </div>

      <div className="match-teams">
        <div className="team">
          <span className="team-flag">{flag(match.home_team)}</span>
          <span className="team-name">{match.home_team}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
          <span className="match-vs">VS</span>
          {match.venue && (
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: 'center', maxWidth: 90 }}>
              📍 {match.venue}
            </span>
          )}
        </div>
        <div className="team">
          <span className="team-flag">{flag(match.away_team)}</span>
          <span className="team-name">{match.away_team}</span>
        </div>
      </div>

      {submitted || existingPred ? (
        <div className="prediction-row" style={{ justifyContent: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tu predicción:</span>
          <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem', color: 'var(--accent-gold)' }}>
            {existingPred?.pred_home ?? predHome} – {existingPred?.pred_away ?? predAway}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>✓ Enviada</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="prediction-row">
          <span className="pred-label">Mi pred.</span>
          <div className="pred-inputs">
            <input
              type="number"
              className="pred-input"
              min="0"
              max="20"
              placeholder="0"
              value={predHome}
              onChange={(e) => setPredHome(e.target.value)}
              required
              aria-label={'Goles ' + match.home_team}
            />
            <span className="pred-sep">–</span>
            <input
              type="number"
              className="pred-input"
              min="0"
              max="20"
              placeholder="0"
              value={predAway}
              onChange={(e) => setPredAway(e.target.value)}
              required
              aria-label={'Goles ' + match.away_team}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={loading}
            style={{ flexShrink: 0 }}
          >
            {loading ? '…' : '⚡ Enviar'}
          </button>
        </form>
      )}

      {match.group_name && (
        <div className="match-meta">
          <span>🏆 {match.group_name}</span>
          <span>🕹️ Fase de grupos</span>
        </div>
      )}
    </div>
  );
}

/** Top-3 podium widget */
function PodiumWidget({ players }) {
  if (!players || players.length < 3) {
    return (
      <div className="empty-state" style={{ padding: '2rem' }}>
        <div className="empty-icon">🏆</div>
        <p>No hay suficientes datos para el podio.</p>
      </div>
    );
  }

  const [second, first, third] = [players[1], players[0], players[2]];

  function PodiumItem({ player, rank }) {
    const initials = (player.username || '??').slice(0, 2).toUpperCase();
    const color = avatarColor(player.username || '');
    return (
      <div className={'podium-item podium-' + rank}>
        <div className="podium-avatar" style={{ background: color, color: 'white' }}>
          {initials}
        </div>
        <div className="podium-name">{player.username}</div>
        <div className="podium-pts">{player.total_points ?? player.points ?? 0} pts</div>
        <div className="podium-block">
          {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
        </div>
      </div>
    );
  }

  return (
    <div className="podium" style={{ paddingTop: '1rem' }}>
      <PodiumItem player={second} rank={2} />
      <PodiumItem player={first} rank={1} />
      <PodiumItem player={third} rank={3} />
    </div>
  );
}

/** Prediction history card */
function PredictionHistoryCard({ prediction }) {
  const hasPoints = prediction.points > 0;
  const isCorrectScore = prediction.points >= 3;
  const isCorrectResult = prediction.points === 1;

  const resultLabel = () => {
    if (prediction.points == null || prediction.status !== 'finished') {
      return <span className="chip">⏳ Pendiente</span>;
    }
    if (isCorrectScore) {
      return (
        <span className="chip" style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--accent-green)', borderColor: 'rgba(16,185,129,0.3)' }}>
          🎯 Marcador exacto
        </span>
      );
    }
    if (isCorrectResult) {
      return (
        <span className="chip" style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--accent-blue)', borderColor: 'rgba(59,130,246,0.3)' }}>
          ✅ Resultado correcto
        </span>
      );
    }
    return (
      <span className="chip" style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--accent-red)', borderColor: 'rgba(239,68,68,0.25)' }}>
        ❌ Sin puntos
      </span>
    );
  };

  return (
    <div
      className="card"
      style={{
        padding: '1rem 1.25rem',
        borderColor: hasPoints ? 'rgba(16,185,129,0.2)' : 'var(--border-color)',
        marginBottom: '0.625rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 160 }}>
        <span style={{ fontSize: '1.1rem' }}>{flag(prediction.home_team)}</span>
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {prediction.home_team}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>vs</span>
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {prediction.away_team}
        </span>
        <span style={{ fontSize: '1.1rem' }}>{flag(prediction.away_team)}</span>
      </div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
          Tu pred.
        </div>
        <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem', color: 'var(--accent-gold)' }}>
          {prediction.pred_home} – {prediction.pred_away}
        </div>
      </div>

      {prediction.status === 'finished' ? (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
            Real
          </div>
          <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
            {prediction.actual_home ?? '?'} – {prediction.actual_away ?? '?'}
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginBottom: 2 }}>Fecha</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{formatDate(prediction.match_date)}</div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {resultLabel()}
        {prediction.points != null && prediction.status === 'finished' && (
          <span className="pred-points" style={{ fontSize: '0.8rem', padding: '0.25rem 0.625rem' }}>
            +{prediction.points} pts
          </span>
        )}
      </div>
    </div>
  );
}

/** AI Tips panel */
function AiTipsPanel({ tips, loading }) {
  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
        <div className="spinner" style={{ margin: '0 auto', width: 28, height: 28, borderWidth: 2 }} />
      </div>
    );
  }

  const tipList = Array.isArray(tips) ? tips : (tips?.tips || tips?.data || []);
  const displayTips = tipList.slice(0, 3);

  if (!displayTips.length) {
    return (
      <div className="ai-panel">
        <div className="ai-header">
          <span>🤖</span> IA Insights
        </div>
        <p className="ai-insight" style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
          No hay consejos disponibles ahora. Vuelve pronto.
        </p>
      </div>
    );
  }

  const ICONS = ['💡', '⚡', '🎯'];

  return (
    <div className="ai-panel">
      <div className="ai-header">
        <span>🤖</span> Consejos de puntuación
      </div>
      {displayTips.map((tip, i) => (
        <div
          key={i}
          className="ai-insight"
          style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', marginBottom: i < displayTips.length - 1 ? '0.75rem' : 0 }}
        >
          <span style={{ color: 'var(--accent-purple)', flexShrink: 0, marginTop: 1 }}>
            {ICONS[i % 3]}
          </span>
          <span>
            {typeof tip === 'string' ? tip : (tip.tip || tip.text || tip.message || JSON.stringify(tip))}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────
   Main Dashboard component
───────────────────────────────────────── */
export default function Dashboard() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const now = useLiveClock();

  const [upcomingMatches, setUpcomingMatches] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [aiTips, setAiTips] = useState([]);

  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingPredictions, setLoadingPredictions] = useState(true);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);
  const [loadingAI, setLoadingAI] = useState(true);

  /* ── Derived stats ── */
  const computeStats = useCallback(() => {
    const finished = myPredictions.filter((p) => p.status === 'finished');
    const correct = finished.filter((p) => p.points > 0).length;
    const totalPts = finished.reduce((s, p) => s + (p.points || 0), 0);
    const accuracy = finished.length > 0 ? Math.round((correct / finished.length) * 100) : 0;
    let streak = 0;
    const sorted = [...finished].sort((a, b) => new Date(b.match_date) - new Date(a.match_date));
    for (const p of sorted) {
      if (p.points > 0) streak++;
      else break;
    }
    return { totalPts, total: myPredictions.length, accuracy, streak, finishedCount: finished.length };
  }, [myPredictions]);

  const stats = computeStats();

  /* ── Fetchers ── */
  const fetchUpcoming = useCallback(async () => {
    setLoadingMatches(true);
    try {
      const { data } = await matchesAPI.getAll({ status: 'scheduled' });
      const list = Array.isArray(data) ? data : (data?.matches || data?.data || []);
      setUpcomingMatches(list.slice(0, 3));
    } catch {
      addToast('No se pudieron cargar los próximos partidos', 'error');
    } finally {
      setLoadingMatches(false);
    }
  }, [addToast]);

  const fetchPredictions = useCallback(async () => {
    setLoadingPredictions(true);
    try {
      const { data } = await predictionsAPI.getMy();
      const list = Array.isArray(data) ? data : (data?.predictions || data?.data || []);
      setMyPredictions(list);
    } catch {
      /* user may have no predictions yet */
    } finally {
      setLoadingPredictions(false);
    }
  }, []);

  const fetchLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const { data } = await leaderboardAPI.stats();
      setLeaderboardData(data);
    } catch {
      /* non-critical */
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  const fetchAI = useCallback(async () => {
    setLoadingAI(true);
    try {
      const { data } = await aiAPI.tips();
      const tips = Array.isArray(data) ? data : (data?.tips || data?.data || []);
      setAiTips(tips);
    } catch {
      /* AI optional */
    } finally {
      setLoadingAI(false);
    }
  }, []);

  useEffect(() => {
    fetchUpcoming();
    fetchPredictions();
    fetchLeaderboard();
    fetchAI();
  }, [fetchUpcoming, fetchPredictions, fetchLeaderboard, fetchAI]);

  /* ── Top 3 extraction ── */
  const top3 = (() => {
    if (!leaderboardData) return [];
    if (Array.isArray(leaderboardData)) return leaderboardData.slice(0, 3);
    return (
      leaderboardData.top_players ||
      leaderboardData.players ||
      leaderboardData.global ||
      leaderboardData.ranking ||
      []
    ).slice(0, 3);
  })();

  /* ── Greeting ── */
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const dateStr = now.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const recentPredictions = myPredictions
    .slice()
    .sort((a, b) => new Date(b.created_at || b.match_date) - new Date(a.created_at || a.match_date))
    .slice(0, 5);

  /* ──────────────────── RENDER ──────────────────── */
  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* ══ PAGE HEADER ══ */}
      <div className="page-header" style={{ marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>

          {/* Left: avatar + greeting */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: 52, height: 52,
              borderRadius: 'var(--radius-full)',
              background: user?.avatar_color || avatarColor(user?.username || ''),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '1.15rem', color: 'white',
              boxShadow: '0 0 0 3px rgba(245,158,11,0.35), 0 4px 16px rgba(0,0,0,0.4)',
              flexShrink: 0,
            }}>
              {(user?.username || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 3, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span>👋</span> {greeting}
              </div>
              <h1 style={{
                fontFamily: 'Outfit', fontWeight: 900, fontSize: '1.8rem', lineHeight: 1.1,
                background: 'linear-gradient(135deg, #f1f5f9 0%, #94a3b8 100%)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                margin: 0,
              }}>
                {'¡Hola, '}
                <span style={{
                  background: 'var(--gradient-gold)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}>
                  {user?.username}
                </span>
                {'! ⚽'}
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 4 }}>
                Bienvenido a tu panel de predicciones del Mundial 2026
              </p>
            </div>
          </div>

          {/* Right: live clock */}
          <div style={{
            background: 'var(--gradient-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-lg)',
            padding: '0.875rem 1.375rem',
            textAlign: 'right',
            backdropFilter: 'blur(12px)',
            flexShrink: 0,
          }}>
            <div style={{
              fontFamily: 'Outfit', fontSize: '1.6rem', fontWeight: 800,
              color: 'var(--accent-gold)', letterSpacing: '0.04em', lineHeight: 1,
            }}>
              {timeStr}
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 5, textTransform: 'capitalize' }}>
              📅 {dateStr}
            </div>
          </div>
        </div>

        {/* Gold divider */}
        <div style={{
          height: 1, marginTop: '1.375rem',
          background: 'linear-gradient(90deg, var(--accent-gold), rgba(245,158,11,0.15) 55%, transparent)',
        }} />
      </div>

      {/* ══ STATS ROW ══ */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <StatCard icon="🏅" value={user?.total_points ?? stats.totalPts} label="Puntos Totales" />
        <StatCard icon="🎯" value={stats.total} label="Predicciones" color="#3b82f6" />
        <StatCard icon="✅" value={stats.accuracy + '%'} label="Precisión" color="#10b981" />
        <StatCard icon="🔥" value={stats.streak} label="Racha Actual" color="#ef4444" />
      </div>

      {/* ══ TWO-COLUMN: Matches | Podium + AI ══ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 340px',
          gap: '1.5rem',
          marginBottom: '2rem',
          alignItems: 'start',
        }}
        className="db-grid"
      >
        {/* LEFT: Upcoming Matches */}
        <section>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h2 className="section-title" style={{ marginBottom: 0 }}>⏰ Próximos Partidos</h2>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/matches')}>
              Ver todos →
            </button>
          </div>

          {loadingMatches ? (
            <div style={{ textAlign: 'center', padding: '3rem 0' }}>
              <div className="spinner" />
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.5rem' }}>Cargando partidos…</p>
            </div>
          ) : upcomingMatches.length === 0 ? (
            <div className="empty-state" style={{ padding: '2.5rem 1rem' }}>
              <div className="empty-icon">📭</div>
              <h3>Sin partidos programados</h3>
              <p>No hay partidos próximos disponibles en este momento</p>
              <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => navigate('/matches')}>
                Ver todos los partidos
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {upcomingMatches.map((match) => (
                <UpcomingMatchCard
                  key={match.id}
                  match={match}
                  onPredicted={fetchPredictions}
                />
              ))}
            </div>
          )}
        </section>

        {/* RIGHT column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* Podium */}
          <div className="card card-gold" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <h2 className="section-title" style={{ marginBottom: 0, fontSize: '1.05rem' }}>
                🏆 Top 3 Global
              </h2>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/leaderboard')}>
                Ver ranking →
              </button>
            </div>

            {loadingLeaderboard ? (
              <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                <div className="spinner" style={{ margin: '0 auto', width: 28, height: 28, borderWidth: 2 }} />
              </div>
            ) : (
              <PodiumWidget players={top3} />
            )}

            {leaderboardData?.my_rank && (
              <div style={{ textAlign: 'center', marginTop: -4, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Tu posición:{' '}
                <span style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>#{leaderboardData.my_rank}</span>
              </div>
            )}
          </div>

          {/* AI Tips */}
          <div className="card" style={{
            padding: '1.25rem',
            background: 'linear-gradient(135deg, rgba(139,92,246,0.07), rgba(59,130,246,0.04))',
            borderColor: 'rgba(139,92,246,0.2)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <h2 className="section-title" style={{ marginBottom: 0, fontSize: '1.05rem', color: 'var(--accent-purple)' }}>
                🤖 IA Tips
              </h2>
              <span style={{
                fontSize: '0.63rem', padding: '0.15rem 0.5rem',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(139,92,246,0.15)',
                color: 'var(--accent-purple)',
                border: '1px solid rgba(139,92,246,0.25)',
                fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em',
              }}>
                BETA
              </span>
            </div>
            <AiTipsPanel tips={aiTips} loading={loadingAI} />
          </div>

          {/* Quick links */}
          <div className="card" style={{ padding: '1rem 1.25rem' }}>
            <div className="section-title" style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              🔗 Accesos Rápidos
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {[
                { icon: '⚽', label: 'Ver partidos y predecir', path: '/matches' },
                { icon: '🏟️', label: 'Mis salas privadas', path: '/rooms' },
                { icon: '🏆', label: 'Clasificación global', path: '/leaderboard' },
              ].map((item) => (
                <button
                  key={item.path}
                  className="btn btn-secondary btn-sm"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                  onClick={() => navigate(item.path)}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ══ MY PREDICTIONS HISTORY ══ */}
      <section style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <h2 className="section-title" style={{ marginBottom: 0 }}>📋 Mis Últimas Predicciones</h2>
          {myPredictions.length > 5 && (
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/matches')}>
              Ver todas →
            </button>
          )}
        </div>

        {loadingPredictions ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 0' }}>
            <div className="spinner" />
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.5rem' }}>Cargando predicciones…</p>
          </div>
        ) : recentPredictions.length === 0 ? (
          <div className="empty-state" style={{ padding: '2.5rem 1rem' }}>
            <div className="empty-icon">🎯</div>
            <h3>Aún no tienes predicciones</h3>
            <p>¡Haz tu primera predicción en los próximos partidos!</p>
            <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => navigate('/matches')}>
              Ir a partidos
            </button>
          </div>
        ) : (
          <div>
            {recentPredictions.map((pred) => (
              <PredictionHistoryCard key={pred.id} prediction={pred} />
            ))}

            {/* Summary bar */}
            {stats.finishedCount > 0 && (
              <div className="card card-green" style={{ padding: '1rem 1.25rem', marginTop: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    📊 Resumen: <strong>{stats.finishedCount}</strong> partidos terminados
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem' }}>
                    {[
                      { val: stats.totalPts, label: 'Puntos', color: 'var(--accent-gold)' },
                      { val: stats.accuracy + '%', label: 'Precisión', color: 'var(--accent-green)' },
                      { val: '🔥 ' + stats.streak, label: 'Racha', color: 'var(--accent-red)' },
                    ].map(({ val, label, color }) => (
                      <div key={label} style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color }}>{val}</div>
                        <div style={{ fontSize: '0.63rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
                {stats.accuracy > 0 && (
                  <div style={{ marginTop: '0.875rem' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                      Precisión global
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: stats.accuracy + '%' }} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ══ SCORE RULES ══ */}
      <section style={{ marginBottom: '2rem' }}>
        <h2 className="section-title">📏 Sistema de Puntuación</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
          {[
            { pts: '+3', title: 'Marcador exacto', desc: 'Aciertas el resultado exacto del partido', icon: '🎯' },
            { pts: '+1', title: 'Resultado correcto', desc: 'Aciertas victoria/empate/derrota pero no el marcador', icon: '✅' },
            { pts: '+0', title: 'Fallo', desc: 'El resultado real es diferente a tu predicción', icon: '❌' },
          ].map((rule) => (
            <div key={rule.pts} className="rule-item">
              <div style={{ fontSize: '1.3rem', flexShrink: 0 }}>{rule.icon}</div>
              <div className="rule-text" style={{ flex: 1 }}>
                <h4>{rule.title}</h4>
                <p>{rule.desc}</p>
              </div>
              <div className="rule-pts" style={{ marginLeft: 'auto', flexShrink: 0 }}>{rule.pts}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Responsive override */}
      <style>{`
        @media (max-width: 860px) {
          .db-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
