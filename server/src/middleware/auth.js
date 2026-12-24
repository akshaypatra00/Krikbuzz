import jwt from 'jsonwebtoken';
import { getConfig } from '../config.js';
import { User } from '../models/User.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload;
  try {
    payload = jwt.verify(token, getConfig().jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }

  User.findById(payload.sub)
    .then((user) => {
      if (!user) {
        return res.status(401).json({ error: 'Invalid token' });
      }
      req.user = {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        email: user.email,
      };
      return next();
    })
    .catch(next);
}
