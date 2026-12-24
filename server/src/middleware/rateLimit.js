const buckets = new Map();

export function rateLimit({ windowMs = 10_000, max = 5, keyFn } = {}) {
  return (req, res, next) => {
    const key = keyFn ? keyFn(req) : `${req.user?.id || req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const hits = (buckets.get(key) || []).filter((ts) => ts > cutoff);

    if (hits.length >= max) {
      return res.status(429).json({
        error: `Too many messages. Limit is ${max} messages per ${Math.round(windowMs / 1000)} seconds.`,
      });
    }

    hits.push(now);
    buckets.set(key, hits);
    return next();
  };
}

export function clearRateLimits() {
  buckets.clear();
}
