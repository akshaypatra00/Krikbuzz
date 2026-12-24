import { formatOvers, runRate } from './scoring.js';

const BALLS_IN_OVER = 6;
const OVERS_IN_INNINGS = 20;
const WICKETS_IN_INNINGS = 10;

export const SQUADS = {
  'Harbour Hawks': {
    batters: ['A. Mehta', 'R. Iyer', 'S. Dutta', 'K. Nair', 'P. Shah', 'V. Rao', 'N. Gill', 'H. Bose', 'T. Anand', 'M. Kulkarni', 'J. Sen'],
    bowlers: ['T. Anand', 'M. Kulkarni', 'J. Sen', 'H. Bose', 'V. Rao'],
  },
  'Red Fort Riders': {
    batters: ['L. Khan', 'Z. Ali', 'F. Qureshi', 'B. Singh', 'C. Das', 'O. Verma', 'Y. Kapoor', 'D. Paul', 'E. Roy', 'G. Lal', 'W. Joseph'],
    bowlers: ['W. Joseph', 'G. Lal', 'E. Roy', 'D. Paul', 'Y. Kapoor'],
  },
};

const OUTCOMES = [
  { runs: 0, weight: 18 },
  { runs: 1, weight: 30 },
  { runs: 2, weight: 14 },
  { runs: 3, weight: 3 },
  { runs: 4, weight: 12 },
  { runs: 6, weight: 7 },
  { runs: 1, extra: 'wide', weight: 6 },
  { runs: 1, extra: 'no-ball', weight: 4 },
  { runs: 0, wicket: 'bowled', weight: 3 },
  { runs: 0, wicket: 'caught', weight: 2 },
  { runs: 0, wicket: 'lbw', weight: 1 },
];

export function freshCursor(loop = 1, innings = 1) {
  return {
    loop,
    innings,
    battingIndex: innings === 1 ? 0 : 1,
    overNumber: 1,
    legalInOver: 0,
    legalBalls: 0,
    wickets: 0,
    runs: 0,
    striker: 0,
    nonStriker: 1,
    nextBatter: 2,
    bowler: 0,
  };
}

export function rollOutcome() {
  const total = OUTCOMES.reduce((sum, item) => sum + item.weight, 0);
  let pick = Math.floor(Math.random() * total);
  for (const item of OUTCOMES) {
    pick -= item.weight;
    if (pick < 0) {
      return { runs: item.runs, extra: item.extra || null, wicket: item.wicket || null };
    }
  }
  return { runs: 0, extra: null, wicket: null };
}

function sideNames(team, kind) {
  const squad = SQUADS[team];
  if (squad) return squad[kind];
  return kind === 'batters'
    ? ['Batter 1', 'Batter 2', 'Batter 3', 'Batter 4', 'Batter 5', 'Batter 6', 'Batter 7', 'Batter 8', 'Batter 9', 'Batter 10', 'Batter 11']
    : ['Bowler 1', 'Bowler 2', 'Bowler 3', 'Bowler 4', 'Bowler 5'];
}

function describe(outcome, batter, bowler) {
  const runLabel = `${outcome.runs} run${outcome.runs === 1 ? '' : 's'}`;
  if (outcome.wicket === 'bowled') return `${bowler} bowls ${batter}. Bowled.`;
  if (outcome.wicket === 'caught') return `${batter} skies it. Caught.`;
  if (outcome.wicket === 'lbw') return `${bowler} hits ${batter} on the pad. LBW.`;
  if (outcome.extra === 'wide') return `Wide from ${bowler}. ${runLabel} added.`;
  if (outcome.extra === 'no-ball') return `No-ball from ${bowler}. ${runLabel} added. Not a legal ball.`;
  if (outcome.runs === 4) return `Four. ${batter} beats the field.`;
  if (outcome.runs === 6) return `Six. ${batter} clears the rope.`;
  if (outcome.runs === 0) return `${batter} defends ${bowler}. Dot ball.`;
  return `${batter} takes ${runLabel} off ${bowler}.`;
}

function swapEnds(cursor) {
  return { ...cursor, striker: cursor.nonStriker, nonStriker: cursor.striker };
}

export function deliver(cursor, outcome, teams) {
  const battingTeam = teams[cursor.battingIndex];
  const bowlingTeam = teams[1 - cursor.battingIndex];
  const batters = sideNames(battingTeam, 'batters');
  const bowlers = sideNames(bowlingTeam, 'bowlers');
  const batter = batters[Math.min(cursor.striker, batters.length - 1)];
  const bowler = bowlers[cursor.bowler % bowlers.length];
  const legal = !outcome.extra;

  const ball = {
    loop: cursor.loop,
    innings: cursor.innings,
    over: cursor.overNumber,
    ball: legal ? cursor.legalInOver + 1 : cursor.legalInOver,
    batter,
    bowler,
    runs: outcome.runs,
    extra: outcome.extra || null,
    wicket: outcome.wicket || null,
    commentary: describe(outcome, batter, bowler),
  };

  let next = {
    ...cursor,
    runs: cursor.runs + outcome.runs,
    wickets: cursor.wickets + (outcome.wicket ? 1 : 0),
    legalBalls: cursor.legalBalls + (legal ? 1 : 0),
    legalInOver: cursor.legalInOver + (legal ? 1 : 0),
  };

  if (outcome.wicket) {
    next = { ...next, striker: next.nextBatter, nextBatter: next.nextBatter + 1 };
  } else if (outcome.runs % 2 === 1) {
    next = swapEnds(next);
  }

  if (next.legalInOver === BALLS_IN_OVER) {
    next = swapEnds({
      ...next,
      legalInOver: 0,
      overNumber: next.overNumber + 1,
      bowler: next.bowler + 1,
    });
  }

  const score = {
    runs: next.runs,
    wickets: next.wickets,
    overs: formatOvers(next.legalBalls),
    runRate: runRate(next.runs, next.legalBalls),
    legalBalls: next.legalBalls,
    innings: cursor.innings,
    loop: cursor.loop,
    battingTeam,
    bowlingTeam,
  };

  if (next.wickets >= WICKETS_IN_INNINGS || next.legalBalls >= OVERS_IN_INNINGS * BALLS_IN_OVER) {
    next = cursor.innings === 1
      ? freshCursor(cursor.loop, 2)
      : freshCursor(cursor.loop + 1, 1);
  }

  return { ball, score, cursor: next };
}

export function resumeCursor(balls, teams = ['Harbour Hawks', 'Red Fort Riders']) {
  if (!balls.length) return freshCursor(1, 1);
  const last = balls[balls.length - 1];
  const slice = balls.filter((ball) => ball.loop === last.loop && ball.innings === last.innings);
  let cursor = freshCursor(last.loop, last.innings);
  for (const ball of slice) {
    cursor = deliver(cursor, {
      runs: ball.runs,
      extra: ball.extra,
      wicket: ball.wicket,
    }, teams).cursor;
  }
  return cursor;
}
