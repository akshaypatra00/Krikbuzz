import jwt from 'jsonwebtoken';
import { getConfig } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    getConfig().jwtSecret,
    { expiresIn: '7d' },
  );
}
