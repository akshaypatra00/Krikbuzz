import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { getConfig } from '../config.js';
import { OtpCode } from '../models/OtpCode.js';
import { User } from '../models/User.js';
import { sendOtpEmail } from './brevo.js';

const TEN_MINUTES = 10 * 60 * 1000;
const RESEND_WAIT = 60 * 1000;
const MAX_ATTEMPTS = 5;

export function hashOtp(code) {
  return createHash('sha256').update(`${getConfig().jwtSecret}:${code}`).digest('hex');
}

function hashesMatch(stored, incoming) {
  const left = Buffer.from(stored);
  const right = Buffer.from(incoming);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function requestOtp({ email, name, passwordHash = '' }) {
  const recent = await OtpCode.findOne({
    email,
    createdAt: { $gt: new Date(Date.now() - RESEND_WAIT) },
  });
  if (recent) {
    const error = new Error('Wait a minute before asking for another code.');
    error.status = 429;
    throw error;
  }

  const code = String(randomInt(100000, 1000000));
  await sendOtpEmail({ to: email, code });
  await OtpCode.deleteMany({ email });
  await OtpCode.create({
    email,
    name: name || '',
    passwordHash,
    codeHash: hashOtp(code),
    expiresAt: new Date(Date.now() + TEN_MINUTES),
    attempts: 0,
  });
}

export async function consumeOtp({ email, code }) {
  const record = await OtpCode.findOne({ email }).sort({ createdAt: -1 });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    const error = new Error('That code is expired. Ask for a new one.');
    error.status = 401;
    throw error;
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    const error = new Error('Too many attempts. Ask for a new code.');
    error.status = 429;
    throw error;
  }
  if (!hashesMatch(record.codeHash, hashOtp(code))) {
    record.attempts += 1;
    await record.save();
    const error = new Error('That code is not right.');
    error.status = 401;
    throw error;
  }

  await OtpCode.deleteMany({ email });
  return record;
}

export async function verifyOtp({ email, code }) {
  const record = await consumeOtp({ email, code });

  let user = await User.findOne({ email });
  if (!user) {
    const { adminEmail } = getConfig();
    const role = adminEmail && email === adminEmail ? 'admin' : 'fan';
    user = await User.create({
      name: record.name,
      email,
      ...(record.passwordHash ? { passwordHash: record.passwordHash } : {}),
      role,
    });
  }
  return user;
}
