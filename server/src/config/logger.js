import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["api-subscription-key"]',
      'authorization',
      'cookie',
      'password',
      'apiKey',
      'api-subscription-key',
      '*.authorization',
      '*.cookie',
      '*.password',
      '*.apiKey',
      '*.api-subscription-key',
      'req.body.password',
      'req.body.apiKey',
    ],
    censor: '[redacted]',
  },
});
