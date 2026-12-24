import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { AppShell, ScreenMessage } from '../components/AppShell.jsx';
import { BallFeed } from '../components/BallFeed.jsx';
import { StatusPill } from '../components/Brand.jsx';
import { CricketLoader, StadiumIllustration } from '../components/CricketArt.jsx';
import { Leaderboard } from '../components/Leaderboard.jsx';
import { MatchAiBot } from '../components/MatchAiBot.jsx';
import { Predictions } from '../components/Predictions.jsx';
import { Scoreboard } from '../components/Scoreboard.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';

export function MatchCentre() {
  const { id } = useParams();
  const [match, setMatch] = useState(null);
  const [error, setError] = useState('');
  const live = useMatchSocket(id);

  useEffect(() => {
    let cancelled = false;
    setMatch(null);
    setError('');
    api(`/api/matches/${id}`)
      .then((data) => {
        if (!cancelled) setMatch(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const latest = live.balls.at(-1);

  return (
    <AppShell viewers={live.viewers}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/matches" className="text-sm font-semibold text-lime">
          ← All matches
        </Link>
        <nav className="inline-flex rounded-full border border-line bg-card p-1 text-sm font-semibold" aria-label="Match views">
          <span className="rounded-full bg-lime px-4 py-1.5 text-pitch">
            Match centre
          </span>
          <Link
            to={`/matches/${id}/chat`}
            className="rounded-full px-4 py-1.5 text-mist hover:text-cream"
          >
            Live chat
          </Link>
        </nav>
      </div>

      {error && (
        <div className="mt-8" role="alert">
          <ScreenMessage
            title="That match is not on the card"
            detail={error}
            action={(
              <Link to="/matches" className="rounded-full bg-lime px-4 py-2 text-sm font-semibold text-pitch">
                Back to matches
              </Link>
            )}
          />
        </div>
      )}

      {!error && !match && (
        <CricketLoader label="Opening the match…" detail="Connecting to the live commentary box." />
      )}

      {match && (
        <article className="mt-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={live.balls.length ? 'live' : match.status} />
                <p className="text-sm text-mist">
                  {live.score?.battingTeam || match.battingTeam} batting
                  {' · '}
                  Loop {live.score?.loop || match.loop}
                </p>
              </div>
              <h1 className="mt-4 font-display text-4xl font-extrabold leading-none sm:text-5xl">
                {match.teams[0]}
                <span className="mt-2 block text-2xl text-mist sm:text-3xl">vs {match.teams[1]}</span>
              </h1>
            </div>
            <StadiumIllustration className="h-24 w-44 shrink-0 sm:h-28 sm:w-52" latest={latest} />
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <Scoreboard match={match} score={live.score} link={live.link} latest={latest} />
            <BallFeed balls={live.balls} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Predictions matchId={id} match={match} score={live.score} />
            <Leaderboard matchId={id} refreshKey={live.balls.length} />
          </div>

          <MatchAiBot matchId={id} />
        </article>
      )}
    </AppShell>
  );
}
