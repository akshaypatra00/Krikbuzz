export function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(runs, legalBalls) {
  if (!legalBalls) return 0;
  return Math.round((runs / (legalBalls / 6)) * 100) / 100;
}

export function scoreInnings(balls) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of balls) {
    runs += ball.runs || 0;
    if (ball.wicket) wickets += 1;
    if (!ball.extra) legalBalls += 1;
  }

  return {
    runs,
    wickets,
    overs: formatOvers(legalBalls),
    runRate: runRate(runs, legalBalls),
    legalBalls,
  };
}

export function emptyScore() {
  return { runs: 0, wickets: 0, overs: '0.0', runRate: 0, legalBalls: 0 };
}
