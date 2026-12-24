import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { id: '6-10', label: '6–10 runs', hint: 'Steady scoring' },
  { id: '11+', label: '11+ runs', hint: 'Big over' },
];

function nextOverFromOvers(oversStr) {
  const [whole, balls] = String(oversStr || '0.0').split('.').map(Number);
  const currentOver = (Number.isFinite(whole) ? whole : 0) + 1;
  return (balls || 0) === 0 ? currentOver : Math.min(currentOver + 1, 20);
}

export function Predictions({ matchId, match, score }) {
  const currentInnings = score?.innings || match.currentInnings || 1;
  const targetOver = nextOverFromOvers(score?.overs || match.score?.overs);
  const [predictions, setPredictions] = useState([]);
  const [submitting, setSubmitting] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    api(`/api/matches/${matchId}/predictions`)
      .then((data) => {
        if (!cancelled && Array.isArray(data.predictions)) {
          setPredictions(data.predictions);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [matchId, targetOver, currentInnings]);

  const existing = predictions.find(
    (p) => p.innings === currentInnings && p.over === targetOver,
  );

  async function submit(bucket) {
    if (submitting || existing) return;
    setError('');
    setNotice('');
    setSubmitting(bucket);
    try {
      const data = await api(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: { innings: currentInnings, over: targetOver, bucket },
      });
      setPredictions((prev) => [...prev, data.prediction]);
      setNotice(`Locked in ${bucket} runs for Over ${targetOver}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting('');
    }
  }

  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-label="Predict the over">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Predict the over</p>
          <h2 className="mt-1 font-display text-xl font-bold text-cream">
            Innings {currentInnings} · Over {targetOver}
          </h2>
        </div>
        <span className="rounded-full bg-pitch px-3 py-1 text-xs font-semibold text-mist">
          10 pts exact · 3 pts close
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {BUCKETS.map((b) => {
          const picked = existing?.bucket === b.id;
          return (
            <button
              key={b.id}
              type="button"
              disabled={Boolean(existing) || Boolean(submitting)}
              onClick={() => submit(b.id)}
              className={`rounded-2xl border p-3 text-left transition-all ${
                picked
                  ? 'border-lime bg-lime text-pitch'
                  : 'border-line bg-pitch text-cream hover:border-lime disabled:opacity-60'
              }`}
            >
              <span className="block font-display text-base font-bold">{b.label}</span>
              <span className={`block text-xs ${picked ? 'text-pitch/80' : 'text-mist'}`}>
                {submitting === b.id ? 'Locking…' : b.hint}
              </span>
            </button>
          );
        })}
      </div>

      {notice && <p className="mt-3 text-xs font-semibold text-lime">{notice}</p>}
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-danger/15 px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
