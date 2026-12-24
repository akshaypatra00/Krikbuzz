export function Scoreboard({ match, score, link, latest }) {
  const batting = score?.battingTeam || match.battingTeam;
  const shown = score || match.score || { runs: 0, wickets: 0, overs: '0.0', runRate: 0 };
  const linkLabel = link === 'live' ? 'Live from the server' : link === 'reconnecting' ? 'Reconnecting' : 'Connecting';

  return (
    <section className="rounded-3xl border border-line bg-card p-6" aria-label="Score">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mist">{batting}</p>
        <p className="text-xs font-semibold uppercase tracking-wide text-lime" role="status">{linkLabel}</p>
      </div>
      <p className="mt-3 font-display text-6xl font-extrabold tracking-tight">
        {shown.runs}/{shown.wickets}
      </p>
      <ul className="mt-4 flex gap-6 text-sm">
        <li><span className="block text-mist">Overs</span><span className="font-semibold">{shown.overs}</span></li>
        <li><span className="block text-mist">Run rate</span><span className="font-semibold">{shown.runRate}</span></li>
        <li><span className="block text-mist">Innings</span><span className="font-semibold">{score?.innings || match.currentInnings}</span></li>
      </ul>
      <p className="mt-5 text-sm text-cream">
        {latest?.commentary || 'The next ball will land here as soon as the server bowls it.'}
      </p>
    </section>
  );
}
