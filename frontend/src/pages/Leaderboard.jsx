import { useState, useEffect, useCallback } from 'react';
import { leaderboardAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/* ─── Avatar ─── */
function Avatar({ username, color, size = 36, fontSize = '0.875rem' }) {
  const initials = username?.slice(0, 2).toUpperCase() || '??';
  return (
    <div
      className="user-avatar"
      style={{ width: size, height: size, fontSize, background: color || '#6366f1', color: 'white', flexShrink: 0 }}
    >
      {initials}
    </div>
  );
}

/* ─── Rank badge ─── */
function RankBadge({ rank }) {
  const cls = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
  const emoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;
  return <div className={`rank-badge ${cls}`}>{emoji || rank}</div>;
}

/* ─── Podium ─── */
function Podium({ entries }) {
  if (!entries || entries.length < 2) return null;

  const [p1, p2, p3] = entries;
  // Display order: 2nd – 1st – 3rd
  const display = [
    p2 ? { ...p2, rank: 2 } : null,
    p1 ? { ...p1, rank: 1 } : null,
    p3 ? { ...p3, rank: 3 } : null,
  ].filter(Boolean);

  const configs = {
    1: { height: 100, width: 100, avatarSize: 62, blockBg: 'var(--gradient-gold)', textColor: '#1a0e00', emoji: '🏆' },
    2: { height: 72, width: 85, avatarSize: 50, blockBg: 'linear-gradient(135deg, #94a3b8, #cbd5e1)', textColor: '#1e293b', emoji: '🥈' },
    3: { height: 55, width: 80, avatarSize: 44, blockBg: 'linear-gradient(135deg, #cd7c3a, #d97706)', textColor: 'white', emoji: '🥉' },
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: '1rem',
      padding: '2rem 1rem 0',
      marginBottom: '2.5rem',
    }}>
      {display.map(entry => {
        const cfg = configs[entry.rank];
        const isFirst = entry.rank === 1;
        return (
          <div
            key={entry.user_id || entry.username}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}
          >
            {isFirst && <div style={{ fontSize: '1.75rem' }}>👑</div>}
            <Avatar username={entry.username} color={entry.avatar_color} size={cfg.avatarSize} fontSize={isFirst ? '1.1rem' : '0.9rem'} />
            <div style={{
              fontSize: '0.75rem', fontWeight: 700,
              color: 'var(--text-secondary)',
              textAlign: 'center',
              maxWidth: cfg.width + 10,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {entry.username}
            </div>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--accent-gold)' }}>
              {entry.total_points ?? 0} pts
            </div>
            <div style={{
              width: cfg.width,
              height: cfg.height,
              background: cfg.blockBg,
              borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem',
              color: cfg.textColor,
            }}>
              {cfg.emoji}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Stats Banner ─── */
function StatsBanner({ stats }) {
  const items = [
    { icon: '👥', value: stats?.total_users ?? '—', label: 'Jugadores' },
    { icon: '🎯', value: stats?.total_predictions ?? '—', label: 'Predicciones' },
    { icon: '⚽', value: stats?.finished_matches ?? '—', label: 'Partidos terminados' },
    { icon: '🏆', value: stats?.avg_accuracy ? `${Math.round(stats.avg_accuracy)}%` : '—', label: 'Precisión media' },
  ];

  return (
    <div className="stats-grid" style={{ marginBottom: '2rem' }}>
      {items.map(item => (
        <div key={item.label} className="stat-card">
          <div className="stat-icon">{item.icon}</div>
          <div className="stat-value">{item.value}</div>
          <div className="stat-label">{item.label}</div>
        </div>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════ */
const PAGE_SIZE = 50;

export default function Leaderboard() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [entries, setEntries] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchData = useCallback(async (currentPage = 1) => {
    setLoading(true);
    try {
      const [lbRes, statsRes] = await Promise.allSettled([
        leaderboardAPI.global({ page: currentPage, limit: PAGE_SIZE }),
        leaderboardAPI.stats(),
      ]);

      if (lbRes.status === 'fulfilled') {
        const d = lbRes.value.data;
        const list = Array.isArray(d) ? d : d.leaderboard || d.entries || [];
        setEntries(list);
        setTotal(d.total ?? list.length);
      }

      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value.data);
      }
    } catch {
      addToast('Error al cargar la clasificación', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchData(page); }, [fetchData, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const top3 = entries.slice(0, 3);

  /* find current user's rank in full list */
  const myEntry = entries.find(e => e.user_id === user?.id || e.username === user?.username);

  return (
    <div>
      {/* ── Header ── */}
      <div className="page-header">
        <h1 className="page-title">Clasificación Mundial 🏆</h1>
        <p className="page-subtitle">Ranking global de todos los predictores del Mundial 2026</p>
      </div>

      {/* ── Stats banner ── */}
      {stats && <StatsBanner stats={stats} />}

      {/* ── My position card (if not in top) ── */}
      {myEntry && myEntry.rank > 3 && (
        <div className="card card-gold" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ fontSize: '1.5rem' }}>📍</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Tu posición
            </div>
            <div style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              #{myEntry.rank} en el mundo
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="points-badge" style={{ fontSize: '1.5rem' }}>{myEntry.total_points}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>puntos totales</div>
          </div>
        </div>
      )}

      {/* ── Loading ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem 0' }}>
          <div className="spinner" />
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Cargando clasificación...</p>
        </div>
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏆</div>
          <h3>Sin clasificación disponible</h3>
          <p>Las posiciones aparecerán cuando haya partidos finalizados</p>
        </div>
      ) : (
        <>
          {/* ── Podium ── */}
          {page === 1 && top3.length >= 2 && (
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', background: 'linear-gradient(135deg, rgba(245,158,11,0.05), rgba(255,255,255,0.02))' }}>
              <h2 className="section-title" style={{ justifyContent: 'center', marginBottom: '0' }}>
                🥇 Podio de Honor
              </h2>
              <Podium entries={top3} />
            </div>
          )}

          {/* ── Full table ── */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🏅</span>
                <span style={{ fontWeight: 700 }}>Clasificación completa</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {total} jugadores
              </span>
            </div>

            <div className="table-scroll">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th style={{ width: 60 }}>Pos.</th>
                    <th>Jugador</th>
                    <th style={{ textAlign: 'right' }}>Puntos</th>
                    <th style={{ textAlign: 'right' }}>Predicciones</th>
                    <th style={{ textAlign: 'right' }}>Precisión</th>
                    <th style={{ textAlign: 'right' }}>Mejor racha</th>
                    <th style={{ textAlign: 'right' }}>Racha actual</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, idx) => {
                    const rank = entry.rank || (page - 1) * PAGE_SIZE + idx + 1;
                    const isMe = entry.user_id === user?.id || entry.username === user?.username;

                    return (
                      <tr key={entry.user_id || idx} className={isMe ? 'my-row' : ''}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <RankBadge rank={rank} />
                            {isMe && (
                              <span style={{ fontSize: '0.6rem', color: 'var(--accent-gold)', fontWeight: 800, letterSpacing: '0.04em' }}>
                                TÚ
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="user-cell">
                            <Avatar username={entry.username} color={entry.avatar_color} size={34} />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {entry.username}
                                {isMe && (
                                  <span style={{ marginLeft: '0.4rem', fontSize: '0.7rem', color: 'var(--accent-gold)' }}>★</span>
                                )}
                              </div>
                              {entry.country && (
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{entry.country}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className="points-badge">{entry.total_points ?? 0}</span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                            {entry.predictions_count ?? '—'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span style={{ color: 'var(--accent-green)', fontWeight: 600, fontSize: '0.875rem' }}>
                            {entry.accuracy !== undefined ? `${Math.round(entry.accuracy)}%` : '—'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {(entry.best_streak > 0) ? (
                            <span style={{ color: 'var(--accent-gold)', fontWeight: 700, fontSize: '0.875rem' }}>
                              ⚡ {entry.best_streak}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {(entry.current_streak > 0) ? (
                            <span className="streak-badge">🔥 {entry.current_streak}</span>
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

            {/* ── Pagination ── */}
            {totalPages > 1 && (
              <div style={{
                padding: '1rem 1.5rem',
                borderTop: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Página {page} de {totalPages} · {total} jugadores en total
                </span>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page === 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                  >
                    ← Anterior
                  </button>

                  {/* Page number pills */}
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let p;
                    if (totalPages <= 5) {
                      p = i + 1;
                    } else if (page <= 3) {
                      p = i + 1;
                    } else if (page >= totalPages - 2) {
                      p = totalPages - 4 + i;
                    } else {
                      p = page - 2 + i;
                    }
                    return (
                      <button
                        key={p}
                        className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setPage(p)}
                        style={{ minWidth: 36, justifyContent: 'center' }}
                      >
                        {p}
                      </button>
                    );
                  })}

                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page === totalPages}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
