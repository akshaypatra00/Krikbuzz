import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

export function Leaderboard({ matchId, refreshKey }) {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api(`/api/matches/${matchId}/leaderboard`)
      .then((data) => {
        if (!cancelled && Array.isArray(data.leaderboard)) {
          setRows(data.leaderboard);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [matchId, refreshKey]);

  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-label="Leaderboard">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Leaderboard</p>
      <h2 className="mt-1 font-display text-xl font-bold text-cream">Top predictors</h2>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-mist">
          Predict an over above to get on the board once the over finishes.
        </p>
      ) : (
        <ol className="mt-4 space-y-2.5">
          {rows.slice(0, 8).map((row) => (
            <li
              key={row.userId}
              className="flex items-center justify-between rounded-2xl border border-line/70 bg-pitch px-4 py-2.5 text-sm"
            >
              <span className="flex items-center gap-3 font-semibold text-cream">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-card text-xs text-lime">
                  {row.rank}
                </span>
                {row.userName}
              </span>
              <span className="font-display font-bold text-lime">
                {row.points} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
