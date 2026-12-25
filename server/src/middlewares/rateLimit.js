import { rateLimit } from 'express-rate-limit';
import { isTest } from '../config/env.js';

function noop(_req, _res, next) {
  next();
}

function limited(options) {
  if (isTest) return noop;
  return rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.', details: [] },
      });
    },
    ...options,
  });
}

// General: 300 requests / 15 min / IP on /api
export const generalLimiter = limited({ windowMs: 15 * 60 * 1000, limit: 300 });

// Auth: 10 requests / 15 min / IP on register and login
export const authLimiter = limited({ windowMs: 15 * 60 * 1000, limit: 10 });

// AI routes: 20 requests / min / user (must run after requireAuth)
export const aiLimiter = limited({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => `u:${String(req.user?._id ?? 'anonymous')}`,
});
