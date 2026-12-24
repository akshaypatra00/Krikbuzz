import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getConfig } from '../config.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Prediction } from '../models/Prediction.js';
import { toPublicUser, User } from '../models/User.js';
import { consumeOtp, requestOtp, verifyOtp } from '../services/otp.js';
import { signToken } from '../services/tokens.js';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readSignup(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return { error: 'A valid email is required' };
  }
  if (password.length < 8 || password.length > 72) {
    return { error: 'Password must be between 8 and 72 characters' };
  }
  if (name.length < 1 || name.length > 60) {
    return { error: 'Name must be between 1 and 60 characters' };
  }
  return { email, password, name };
}

function readLogin(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!email || !password) {
    return { error: 'Email and password are required' };
  }
  if (!EMAIL_RE.test(email)) {
    return { error: 'A valid email is required' };
  }
  return { email, password };
}

authRouter.post('/signup', asyncHandler(async (req, res) => {
  const parsed = readSignup(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { adminEmail } = getConfig();
  const role = adminEmail && parsed.email === adminEmail ? 'admin' : 'fan';
  const passwordHash = await bcrypt.hash(parsed.password, 10);

  try {
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role,
    });
    return res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }
    throw err;
  }
}));

authRouter.post('/login', asyncHandler(async (req, res) => {
  const parsed = readLogin(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const user = await User.findOne({ email: parsed.email });
  const matches = user?.passwordHash
    ? await bcrypt.compare(parsed.password, user.passwordHash)
    : false;
  if (!matches) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  return res.json({ token: signToken(user), user: toPublicUser(user) });
}));

authRouter.post('/otp/request', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const isSignup = req.body?.mode === 'signup';
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'A valid email is required' });
  }

  const existing = await User.findOne({ email });
  if (existing && (isSignup || password)) {
    return res.status(409).json({ error: 'An account with that email already exists. Please log in instead.' });
  }
  if (!existing && (name.length < 1 || name.length > 60)) {
    return res.status(400).json({ error: 'Name must be between 1 and 60 characters' });
  }
  if (password && (password.length < 8 || password.length > 72)) {
    return res.status(400).json({ error: 'Password must be between 8 and 72 characters' });
  }

  const passwordHash = password ? await bcrypt.hash(password, 10) : '';

  try {
    await requestOtp({ email, name, passwordHash });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
  return res.json({ status: 'sent' });
}));

authRouter.post('/otp/verify', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the 6-digit code.' });
  }

  try {
    const user = await verifyOtp({ email, code });
    return res.json({ token: signToken(user), user: toPublicUser(user) });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
}));

authRouter.post('/password/reset/request', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'A valid email is required' });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ error: 'No account found with that email.' });
  }

  try {
    await requestOtp({ email, name: user.name });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
  return res.json({ status: 'sent' });
}));

authRouter.post('/password/reset', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the 6-digit code.' });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Password must be between 8 and 72 characters' });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ error: 'No account found with that email.' });
  }

  try {
    await consumeOtp({ email, code });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  user.passwordHash = await bcrypt.hash(password, 10);
  await user.save();

  return res.json({ token: signToken(user), user: toPublicUser(user) });
}));

authRouter.post('/email/change/request', requireAuth, asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  if (email === req.user.email) {
    return res.status(400).json({ error: 'Enter a different email address.' });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  try {
    await requestOtp({ email, name: req.user.name });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
  return res.json({ status: 'sent' });
}));

authRouter.post('/email/change/verify', requireAuth, asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the 6-digit code.' });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  try {
    await consumeOtp({ email, code });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Account not found' });
  }
  user.email = email;
  await user.save();

  return res.json({ token: signToken(user), user: toPublicUser(user) });
}));

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
});

authRouter.get('/profile', requireAuth, asyncHandler(async (req, res) => {
  const [predictions, messagesCount, leaderboard] = await Promise.all([
    Prediction.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean(),
    ChatMessage.countDocuments({ userId: req.user.id }),
    Prediction.aggregate([
      { $match: { points: { $ne: null } } },
      {
        $group: {
          _id: '$userId',
          points: { $sum: '$points' },
          predictions: { $sum: 1 },
        },
      },
      { $sort: { points: -1, predictions: -1 } },
    ]),
  ]);
  const totalPoints = predictions.reduce((sum, p) => sum + (p.points || 0), 0);
  const rankIndex = leaderboard.findIndex((row) => String(row._id) === String(req.user.id));
  const rank = rankIndex >= 0 && leaderboard[rankIndex].points > 0 ? rankIndex + 1 : null;

  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
    stats: {
      predictionsCount: predictions.length,
      settledCount: predictions.filter((p) => p.points !== null).length,
      totalPoints,
      messagesCount,
      rank,
    },
    recentPredictions: predictions.slice(0, 5).map((p) => ({
      id: String(p._id),
      matchId: p.matchId,
      over: p.over,
      innings: p.innings,
      bucket: p.bucket,
      points: p.points,
    })),
  });
}));
