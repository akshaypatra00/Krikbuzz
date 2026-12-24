import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { AppShell, ScreenMessage } from '../components/AppShell.jsx';
import { shortName, StatusPill } from '../components/Brand.jsx';
import { CricketLoader, StadiumIllustration } from '../components/CricketArt.jsx';

function ballBadge(ball) {
  if (ball.wicket) return 'W';
  if (ball.extra === 'wide') return 'Wd';
  if (ball.extra === 'no-ball') return 'Nb';
  return String(ball.runs);
}

function ballChipClass(ball) {
  if (ball.wicket) return 'bg-cream text-pitch';
  if (ball.runs >= 4 && !ball.extra) return 'bg-lime text-white';
  if (ball.extra) return 'bg-amber/20 text-cream';
  return 'bg-cream/10 text-cream';
}

export function Matches() {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');

  function load() {
    api('/api/matches')
      .then((data) => {
        setMatches(data);
        setError('');
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, []);

  const featured = matches?.[0] || null;
  const remaining = matches?.slice(1) || [];
  const thisOver = featured?.thisOver || [];
  const latestBall = thisOver.at(-1) || null;
  const legalBallsInOver = thisOver.filter((b) => !b.extra).length;
  const emptySlots = Math.max(0, 6 - thisOver.length);
  const nextOver = (featured?.currentOver || 1) + 1;
  const overLocked = legalBallsInOver >= 2;

  return (
    <AppShell>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Match card</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">On today</h1>
          <p className="mt-2 max-w-xl text-mist">
            One live match, bowled ball by ball. Jump in to watch, predict the next over or chat with other fans.
          </p>
        </div>
        <StadiumIllustration className="h-20 w-36 self-center shrink-0 sm:h-28 sm:w-52 sm:self-auto" latest={latestBall} />
      </div>

      {error && (
        <div role="alert" className="mt-8 max-w-xl rounded-3xl border border-danger/40 bg-danger/10 p-5">
          <p className="font-semibold">We could not load the matches.</p>
          <p className="mt-1 text-sm text-mist">{error}</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 rounded-full bg-cream px-4 py-2 text-sm font-semibold text-pitch"
          >
            Try again
          </button>
        </div>
      )}

      {!error && matches === null && (
        <CricketLoader label="Loading the card…" detail="Fetching live scores from the pitch." />
      )}

      {matches?.length === 0 && (
        <ScreenMessage title="The card is empty" detail="No matches have been scheduled yet." />
      )}

      {featured && (
        <>
          <article className="mt-8 rounded-3xl border border-line bg-card p-6 shadow-[0_14px_40px_rgba(0,0,0,0.04)] sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mist">
                {featured.id === 'demo' ? 'Demo match' : `Match ${featured.id}`} &middot; {Math.max(featured.viewers ?? 0, 1)} watching
              </p>
              <StatusPill status={featured.status} />
            </div>

            <div className="mt-5 flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
              <TeamBadge name={featured.teams[0]} />
              <p className="text-center text-xs font-semibold uppercase tracking-widest text-mist">vs</p>
              <TeamBadge name={featured.teams[1]} align="end" filled />
            </div>

            <hr className="my-6 border-t border-dashed border-line" />

            <div className="grid gap-6 md:grid-cols-[1fr_1.05fr] md:items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mist">
                  {featured.battingTeam} batting
                </p>
                <p className="mt-2 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
                  {featured.score.runs}/{featured.score.wickets}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-full bg-cream/10 px-3 py-1 text-xs font-semibold text-cream">
                    {featured.score.overs} overs
                  </span>
                  <span className="rounded-full bg-cream/10 px-3 py-1 text-xs font-semibold text-cream">
                    Run rate {featured.score.runRate}
                  </span>
                </div>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                  <Link
                    to={`/matches/${featured.id}`}
                    className="inline-flex justify-center rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                  >
                    Open match centre
                  </Link>
                  <Link
                    to={`/matches/${featured.id}/chat`}
                    className="inline-flex justify-center rounded-full border border-line bg-pitch px-5 py-2.5 text-sm font-semibold text-cream transition hover:border-lime hover:text-lime"
                  >
                    Join live chat
                  </Link>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mist">
                  This over
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {thisOver.map((ball) => (
                    <span
                      key={ball.seq}
                      className={`grid h-10 w-10 place-items-center rounded-full font-display text-xs font-bold ${ballChipClass(ball)}`}
                    >
                      {ballBadge(ball)}
                    </span>
                  ))}
                  {Array.from({ length: emptySlots }).map((_, idx) => (
                    <span
                      key={`empty-${idx}`}
                      className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-line text-xs text-mist"
                      aria-hidden="true"
                    >
                      &middot;
                    </span>
                  ))}
                </div>

                <div className="mt-4 rounded-2xl border border-lime/20 bg-lime/10 p-4">
                  <p className="text-xs font-semibold text-lime">AI commentary</p>
                  <p className="mt-1 text-sm text-cream">
                    {featured.latestCommentary || 'Waiting for the next delivery from the live simulator.'}
                  </p>
                </div>
              </div>
            </div>
          </article>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Link
              to={`/matches/${featured.id}`}
              className="rounded-3xl border border-line bg-card p-5 transition hover:border-lime"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mist">Predict</p>
              <h2 className="mt-2 font-display text-lg font-bold text-cream">
                {overLocked ? 'Next over opens soon' : `Over ${nextOver} is open`}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-mist">
                {overLocked
                  ? `Over ${featured.currentOver} is locked. Pick 0–5, 6–10 or 11+ runs when the next one opens.`
                  : `Lock in 0–5, 6–10 or 11+ runs for over ${nextOver} before it starts.`}
              </p>
            </Link>

            <Link
              to={`/matches/${featured.id}`}
              className="rounded-3xl border border-line bg-card p-5 transition hover:border-lime"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mist">Leaderboard</p>
              <h2 className="mt-2 font-display text-lg font-bold text-cream">
                {featured.topScorer ? `${featured.topScorer.userName} · ${featured.topScorer.points} pts` : 'No points yet'}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-mist">
                {featured.topScorer
                  ? 'Leading the match prediction board. Predict the next over to climb.'
                  : 'Make your first prediction to get on the board.'}
              </p>
            </Link>

            <div className="flex flex-col justify-between rounded-3xl border border-line bg-card p-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mist">Ask the match</p>
                <h2 className="mt-2 font-display text-lg font-bold text-cream">Who is top scorer?</h2>
              </div>
              <div className="mt-4">
                <Link
                  to={`/matches/${featured.id}`}
                  className="inline-flex rounded-full border border-line bg-pitch px-4 py-1.5 text-xs font-semibold text-cream transition hover:border-lime hover:text-lime"
                >
                  Ask a question
                </Link>
              </div>
            </div>
          </div>

          {featured.previousInnings?.length > 0 && (
            <section className="mt-6" aria-label="Previous match innings">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mist">
                Previous innings
              </p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {featured.previousInnings.map((item) => (
                  <li key={`${item.loop}-${item.innings}`}>
                    <Link
                      to={`/matches/${featured.id}`}
                      className="block rounded-3xl border border-line bg-card p-5 transition hover:border-lime"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mist">
                          Loop {item.loop} &middot; Innings {item.innings}
                        </span>
                        <span className="rounded-full bg-cream/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mist">
                          Completed
                        </span>
                      </div>
                      <p className="mt-2 font-display text-base font-bold text-cream">
                        {item.battingTeam}
                      </p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-cream">
                        {item.score.runs}/{item.score.wickets}
                      </p>
                      <p className="mt-1 text-xs text-mist">
                        {item.score.overs} overs &middot; RR {item.score.runRate} vs {item.bowlingTeam}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {remaining.length === 0 && !featured.previousInnings?.length ? (
            <div className="mt-4 rounded-3xl border border-dashed border-line px-6 py-7 text-center text-sm text-mist">
              No other matches today. Check back soon.
            </div>
          ) : remaining.length > 0 ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {remaining.map((match) => (
                <li key={match.id}>
                  <article className="rounded-3xl border border-line bg-card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs uppercase tracking-wide text-mist">
                        Match {match.id} &middot; {match.viewers ?? 0} watching
                      </p>
                      <StatusPill status={match.status} />
                    </div>
                    <p className="mt-3 font-display text-xl font-bold text-cream">
                      {match.teams[0]} vs {match.teams[1]}
                    </p>
                    <p className="mt-1 text-sm text-mist">
                      {match.score.runs}/{match.score.wickets} ({match.score.overs} ov · RR {match.score.runRate})
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to={`/matches/${match.id}`}
                        className="inline-flex rounded-full bg-lime px-4 py-2 text-xs font-semibold text-white"
                      >
                        Open match centre
                      </Link>
                      <Link
                        to={`/matches/${match.id}/chat`}
                        className="inline-flex rounded-full border border-line px-4 py-2 text-xs font-semibold text-cream hover:border-lime hover:text-lime"
                      >
                        Join live chat
                      </Link>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </AppShell>
  );
}

function TeamBadge({ name, align = 'start', filled = false }) {
  return (
    <div className={`flex flex-1 items-center gap-3 ${align === 'end' ? 'flex-row-reverse text-right' : ''}`}>
      <span
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl font-display text-xs font-bold ${
          filled ? 'bg-lime text-white' : 'bg-lime/15 text-lime'
        }`}
      >
        {shortName(name)}
      </span>
      <span className="font-display text-xl font-bold leading-tight sm:text-2xl">{name}</span>
    </div>
  );
}
