import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { Ball } from '../models/Ball.js';
import { ChatMessage, toPublicChatMessage } from '../models/ChatMessage.js';
import { Match, toPublicMatch } from '../models/Match.js';
import { Prediction, toPublicPrediction } from '../models/Prediction.js';
import { askMatchBot } from '../services/gemini.js';
import { checkChatModeration } from '../services/moderation.js';
import { BUCKETS } from '../services/predictions.js';
import { emptyScore, scoreInnings } from '../services/scoring.js';
import { decorateBalls, getViewerCount, publishChat } from '../ws/hub.js';

export const matchesRouter = Router();
const chatRateLimit = rateLimit({ windowMs: 10_000, max: 5 });

function publicScore(score) {
  return {
    runs: score.runs,
    wickets: score.wickets,
    overs: score.overs,
    runRate: score.runRate,
  };
}

async function scoreFor(match) {
  const balls = await Ball.find({
    matchId: match.id,
    loop: match.loop,
    innings: match.currentInnings,
  }).sort({ seq: 1 }).lean();
  return publicScore(balls.length ? scoreInnings(balls) : emptyScore());
}

async function summaryFor(match) {
  const [allBalls, topRows] = await Promise.all([
    Ball.find({ matchId: match.id }).sort({ seq: 1 }).lean(),
    Prediction.aggregate([
      { $match: { matchId: match.id, points: { $ne: null } } },
      {
        $group: {
          _id: '$userId',
          userName: { $last: '$userName' },
          points: { $sum: '$points' },
        },
      },
      { $sort: { points: -1 } },
      { $limit: 1 },
    ]),
  ]);

  const currentBalls = allBalls.filter(
    (b) => b.loop === match.loop && b.innings === match.currentInnings,
  );
  const score = publicScore(currentBalls.length ? scoreInnings(currentBalls) : emptyScore());
  const latest = currentBalls.at(-1) || null;
  const currentOver = latest ? latest.over : 1;
  const thisOver = latest
    ? currentBalls
        .filter((b) => b.over === latest.over)
        .map((b) => ({
          seq: b.seq,
          over: b.over,
          ball: b.ball,
          runs: b.runs,
          wicket: Boolean(b.wicket),
          extra: b.extra || null,
          commentary: b.commentary || '',
        }))
    : [];

  const groups = new Map();
  for (const ball of allBalls) {
    if (ball.loop === match.loop && ball.innings === match.currentInnings) continue;
    const key = `${ball.loop}:${ball.innings}`;
    const list = groups.get(key) || [];
    list.push(ball);
    groups.set(key, list);
  }

  const previousInnings = [...groups.values()]
    .map((list) => {
      const sample = list[0];
      const battingIndex = sample.innings === 1 ? 0 : 1;
      return {
        loop: sample.loop,
        innings: sample.innings,
        battingTeam: match.teams[battingIndex] || match.teams[0],
        bowlingTeam: match.teams[1 - battingIndex] || match.teams[1],
        score: publicScore(scoreInnings(list)),
      };
    })
    .sort((a, b) => b.loop - a.loop || b.innings - a.innings)
    .slice(0, 6);

  return {
    score,
    currentOver,
    thisOver,
    latestCommentary: latest?.commentary || '',
    topScorer: topRows[0]
      ? { userName: topRows[0].userName, points: topRows[0].points }
      : null,
    previousInnings,
  };
}

matchesRouter.get('/', asyncHandler(async (req, res) => {
  const matches = await Match.find().sort({ id: 1 });
  const payload = await Promise.all(matches.map(async (match) => {
    const summary = await summaryFor(match);
    return {
      ...toPublicMatch(match, summary.score),
      viewers: getViewerCount(match.id),
      currentOver: summary.currentOver,
      thisOver: summary.thisOver,
      latestCommentary: summary.latestCommentary,
      topScorer: summary.topScorer,
      previousInnings: summary.previousInnings,
    };
  }));
  res.json(payload);
}));

matchesRouter.get('/:id/balls', asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const since = Number(req.query.since ?? 0);
  const balls = await Ball.find({ matchId: match.id }).sort({ seq: 1 }).lean();
  const filtered = decorateBalls(balls, match.teams)
    .filter((ball) => ball.seq > (Number.isFinite(since) ? since : 0));
  return res.json({ balls: filtered });
}));

matchesRouter.get('/:id/chat', asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const rawLimit = Number(req.query.limit ?? 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50;
  const currentLoop = match.loop || 1;
  const docs = await ChatMessage.find({ matchId: match.id, loop: currentLoop })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return res.json({
    messages: docs.reverse().map(toPublicChatMessage),
  });
}));

matchesRouter.post('/:id/chat', requireAuth, chatRateLimit, asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (text.length < 1 || text.length > 400) {
    return res.status(400).json({ error: 'Message must be between 1 and 400 characters' });
  }

  const moderation = await checkChatModeration(text);
  if (!moderation.allowed) {
    return res.status(422).json({ error: moderation.reason || 'Message blocked by moderation' });
  }

  const created = await ChatMessage.create({
    matchId: match.id,
    loop: match.loop || 1,
    userId: req.user.id,
    userName: req.user.name,
    userRole: req.user.role,
    text,
  });

  const payload = toPublicChatMessage(created);
  publishChat(match.id, payload);
  return res.status(201).json({ message: payload });
}));

matchesRouter.get('/:id/predictions', requireAuth, asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const docs = await Prediction.find({
    matchId: match.id,
    userId: req.user.id,
    loop: match.loop,
  }).sort({ innings: 1, over: 1 }).lean();

  return res.json({ predictions: docs.map(toPublicPrediction) });
}));

matchesRouter.post('/:id/predictions', requireAuth, asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const innings = Number(req.body?.innings);
  const over = Number(req.body?.over);
  const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket.trim() : '';

  if (![1, 2].includes(innings) || !Number.isInteger(over) || over < 1 || over > 20) {
    return res.status(400).json({ error: 'Valid innings (1 or 2) and over (1-20) are required' });
  }
  if (!BUCKETS.includes(bucket)) {
    return res.status(400).json({ error: 'Bucket must be 0-5, 6-10, or 11+' });
  }

  if (innings < match.currentInnings) {
    return res.status(409).json({ error: 'That innings has already finished' });
  }

  const started = await Ball.exists({
    matchId: match.id,
    loop: match.loop,
    innings,
    over,
  });
  if (started) {
    return res.status(409).json({ error: `Over ${over} has already started. Predict the next over.` });
  }

  try {
    const created = await Prediction.create({
      userId: req.user.id,
      userName: req.user.name,
      matchId: match.id,
      loop: match.loop,
      innings,
      over,
      bucket,
    });
    return res.status(201).json({ prediction: toPublicPrediction(created) });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'You already submitted a prediction for that over' });
    }
    throw err;
  }
}));

matchesRouter.get('/:id/leaderboard', asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const rows = await Prediction.aggregate([
    { $match: { matchId: match.id, points: { $ne: null } } },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        points: { $sum: '$points' },
        predictions: { $sum: 1 },
      },
    },
    { $sort: { points: -1, predictions: -1 } },
    { $limit: 20 },
  ]);

  return res.json({
    leaderboard: rows.map((row, idx) => ({
      rank: idx + 1,
      userId: row._id,
      userName: row.userName,
      points: row.points,
      predictions: row.predictions,
    })),
  });
}));

matchesRouter.post('/:id/ask', requireAuth, asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (question.length < 1 || question.length > 500) {
    return res.status(400).json({ error: 'Question must be between 1 and 500 characters' });
  }

  const inningsBalls = await Ball.find({
    matchId: match.id,
    loop: match.loop,
    innings: match.currentInnings,
  }).sort({ seq: 1 }).lean();

  const score = publicScore(inningsBalls.length ? scoreInnings(inningsBalls) : emptyScore());

  try {
    const result = await askMatchBot({ match, score, inningsBalls, question });
    return res.json(result);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
}));

matchesRouter.post('/:id/simulate', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id }).lean();
  if (!match) return res.status(404).json({ error: 'Match not found' });
  return res.json({ status: 'running', matchId: match.id });
}));

matchesRouter.get('/:id', asyncHandler(async (req, res) => {
  const match = await Match.findOne({ id: req.params.id });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  return res.json({
    ...toPublicMatch(match, await scoreFor(match)),
    viewers: getViewerCount(match.id),
  });
}));
