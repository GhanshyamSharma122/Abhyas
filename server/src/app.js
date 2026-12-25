import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { env, corsOrigins, ROOT_DIR } from './config/env.js';
import { logger } from './config/logger.js';
import { originCheck } from './middlewares/origin.js';
import { generalLimiter } from './middlewares/rateLimit.js';
import { apiNotFound, errorHandler } from './middlewares/error.js';
import apiRouter from './routes/index.js';

export function createApp() {
  const app = express();

  // 1. proxy + headers
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // 2. request logging with request id
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customProps: (req) => ({ requestId: req.id }),
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: {
        req: (req) => ({ method: req.method, path: String(req.url ?? '').split('?')[0] }),
        res: (res) => ({ status: res.statusCode }),
      },
    }),
  );

  // 3. security headers with CSP
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );

  // 4. CORS
  app.use(cors({ origin: corsOrigins, credentials: true }));

  // 5. body parsing
  app.use(express.json({ limit: '1mb' }));

  // 6. cookies
  app.use(cookieParser());

  // 7. origin check for state-changing methods
  app.use(originCheck);

  // 8. general rate limit on /api
  app.use('/api', generalLimiter);

  // 9. API router
  app.use('/api/v1', apiRouter);

  // 10. unknown API routes
  app.use('/api', apiNotFound);

  // 11. production static client
  if (env.NODE_ENV === 'production') {
    const dist = path.join(ROOT_DIR, 'client', 'dist');
    const indexHtml = path.join(dist, 'index.html');
    app.use(express.static(dist));
    app.get('/{*splat}', (_req, res, next) => {
      if (!fs.existsSync(indexHtml)) return next();
      return res.sendFile(indexHtml);
    });
  }

  // 12. error middleware
  app.use(errorHandler);

  return app;
}

export const app = createApp();
export default app;
