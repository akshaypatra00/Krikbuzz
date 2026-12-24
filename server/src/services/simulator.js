import { Ball, toPublicBall } from '../models/Ball.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { DEMO_MATCH, Match } from '../models/Match.js';
import { deliver, resumeCursor, rollOutcome } from './cricket.js';
import { generateBallCommentary } from './gemini.js';
import { settleOverPredictions } from './predictions.js';
import { publishBall, publishChatClear, publishCommentary } from '../ws/hub.js';

const MATCH_ID = DEMO_MATCH.id;
const TICK_MS = 3000;

let cursor = null;
let seq = 0;
let teams = DEMO_MATCH.teams;
let timer = null;
let started = false;
let bowling = false;

async function hydrate() {
  const match = await Match.findOne({ id: MATCH_ID });
  teams = match?.teams?.length === 2 ? match.teams : DEMO_MATCH.teams;
  const balls = await Ball.find({ matchId: MATCH_ID }).sort({ seq: 1 }).lean();
  seq = balls.at(-1)?.seq || 0;
  cursor = resumeCursor(balls, teams);
  await ChatMessage.deleteMany({ matchId: MATCH_ID, loop: { $ne: cursor.loop } });
  await Match.updateOne(
    { id: MATCH_ID },
    {
      $set: {
        status: 'live',
        loop: cursor.loop,
        currentInnings: cursor.innings,
        battingIndex: cursor.battingIndex,
      },
    },
  );
}

export async function bowlNext() {
  if (!cursor) await hydrate();
  const result = deliver(cursor, rollOutcome(), teams);
  seq += 1;
  let saved;
  try {
    saved = await Ball.create({
      matchId: MATCH_ID,
      seq,
      ...result.ball,
    });
  } catch (err) {
    if (err?.code === 11000) {
      await hydrate();
      return null;
    }
    throw err;
  }
  cursor = result.cursor;
  await Match.updateOne(
    { id: MATCH_ID },
    {
      $set: {
        status: 'live',
        loop: cursor.loop,
        currentInnings: cursor.innings,
        battingIndex: cursor.battingIndex,
      },
    },
  );
  const message = toPublicBall(saved, result.score);
  publishBall(MATCH_ID, message);

  // Clear live chat and prune balls older than 4 loops so Atlas/RAM stay bounded
  if (result.cursor.loop > saved.loop) {
    await Promise.all([
      ChatMessage.deleteMany({ matchId: MATCH_ID }),
      Ball.deleteMany({ matchId: MATCH_ID, loop: { $lt: result.cursor.loop - 3 } }),
    ]);
    publishChatClear(MATCH_ID, result.cursor.loop);
  }

  // Settle predictions when an over completes (6th legal ball)
  if (!saved.extra && saved.ball === 6) {
    const overBalls = await Ball.find({
      matchId: MATCH_ID,
      loop: saved.loop,
      innings: saved.innings,
      over: saved.over,
    }).lean();
    const overRuns = overBalls.reduce((sum, b) => sum + (b.runs || 0), 0);
    settleOverPredictions({
      matchId: MATCH_ID,
      loop: saved.loop,
      innings: saved.innings,
      over: saved.over,
      overRuns,
    }).catch((err) => console.error('Failed to settle predictions', err));
  }

  // Enrich highlights asynchronously without blocking the 3s feed
  if (saved.wicket || saved.runs >= 4) {
    generateBallCommentary({ ball: saved, score: result.score })
      .then(async (aiText) => {
        if (!aiText) return;
        await Ball.updateOne({ _id: saved._id }, { $set: { commentary: aiText } });
        publishCommentary(MATCH_ID, {
          type: 'commentary',
          matchId: MATCH_ID,
          seq: saved.seq,
          commentary: aiText,
        });
      })
      .catch(() => {});
  }

  return message;
}

async function tick() {
  if (bowling) return;
  bowling = true;
  try {
    await bowlNext();
  } catch (err) {
    console.error('Simulator could not bowl the next ball', err);
  } finally {
    bowling = false;
    timer = setTimeout(tick, TICK_MS);
  }
}

export async function startSimulator() {
  if (started) return;
  started = true;
  await hydrate();
  await tick();
}

export function stopSimulator() {
  started = false;
  if (timer) clearTimeout(timer);
  timer = null;
}
