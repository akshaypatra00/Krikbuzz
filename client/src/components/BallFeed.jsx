function badge(ball) {
  if (ball.wicket) return 'W';
  if (ball.extra === 'wide') return 'Wd';
  if (ball.extra === 'no-ball') return 'Nb';
  return String(ball.runs);
}

function badgeClass(ball) {
  if (ball.wicket) return 'bg-danger text-pitch';
  if (ball.runs >= 4 && !ball.extra) return 'bg-lime text-pitch';
  if (ball.extra) return 'bg-amber text-pitch';
  return 'bg-pitch text-cream';
}

function notation(ball) {
  if (ball.ball === 6 && !ball.extra) return `${ball.over}.0`;
  return `${Math.max(ball.over - 1, 0)}.${ball.ball}`;
}

export function BallFeed({ balls }) {
  const latest = [...balls].slice(-12).reverse();

  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-label="Ball feed">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mist">Ball feed</p>
      {latest.length === 0 ? (
        <p className="mt-6 text-sm text-mist">The first delivery has not been bowled.</p>
      ) : (
        <ol className="mt-4 max-h-96 space-y-3 overflow-auto">
          {latest.map((ball) => (
            <li key={ball.seq} className="flex items-start gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-sm font-bold ${badgeClass(ball)}`}>
                {badge(ball)}
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-wide text-mist">
                  {notation(ball)} · {ball.batter}
                </span>
                <span className="block text-sm text-cream">{ball.commentary}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
