import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Joi from 'joi';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../../..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');

dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(8000),
  MONGO_URI: Joi.string().min(1).required(),
  JWT_SECRET: Joi.string().min(32).required(),
  CORS_ORIGIN: Joi.string().default('http://localhost:5173,http://localhost:8000'),
  COOKIE_SECURE: Joi.boolean().truthy('true').falsy('false').default(false),
  APP_TIMEZONE: Joi.string().default('Asia/Kolkata'),
  LOG_LEVEL: Joi.string().valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent').default('info'),
  LLM_PROVIDER: Joi.string().valid('sarvam', 'mock').default('mock'),
  DECISION_PROVIDER: Joi.string().valid('prism', 'llm', 'mock').default('mock'),
  STT_PROVIDER: Joi.string().valid('sarvam', 'mock').default('mock'),
  OCR_PROVIDER: Joi.string().valid('sarvam', 'mock').default('mock'),
  TTS_PROVIDER: Joi.string().valid('sarvam', 'mock').default('mock'),
  TRANSLATE_PROVIDER: Joi.string().valid('sarvam', 'mock').default('mock'),
  SARVAM_API_KEY: Joi.string().allow('').default(''),
  SARVAM_BASE_URL: Joi.string().uri().default('https://api.sarvam.ai'),
  SARVAM_LLM_MODEL: Joi.string().default('sarvam-105b'),
  SARVAM_TTS_SPEAKER_HI: Joi.string().default('aparna_hi_customer'),
  SARVAM_TTS_SPEAKER_EN: Joi.string().default('shubh_enhi_ads'),
  USER_DAILY_AI_LIMIT: Joi.number().integer().min(1).default(200),
});

const { error, value } = schema.validate(process.env, { abortEarly: false, allowUnknown: true, convert: true });

if (error) {
  const lines = error.details.map((d) => `  - ${d.message}`).join('\n');
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration (.env):\n${lines}`);
  process.exit(1);
}

const usesSarvam = ['LLM_PROVIDER', 'DECISION_PROVIDER', 'STT_PROVIDER', 'OCR_PROVIDER', 'TTS_PROVIDER', 'TRANSLATE_PROVIDER'].some(
  (key) => value[key] === 'sarvam' || value[key] === 'prism',
);

if (usesSarvam && !value.SARVAM_API_KEY) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration (.env):\n  - SARVAM_API_KEY is required when any provider is set to sarvam');
  process.exit(1);
}

export const env = Object.freeze(value);
export function normalizeOrigin(origin) {
  return String(origin).trim().replace(/\/+$/, '');
}

export const corsOrigins = Object.freeze(
  value.CORS_ORIGIN.split(',').map(normalizeOrigin).filter(Boolean),
);
export const isTest = env.NODE_ENV === 'test';
