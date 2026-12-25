import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signSession, sessionCookieOptions, SESSION_COOKIE, SESSION_DAYS } from '../middlewares/auth.js';

const BCRYPT_COST = 12;

export async function register({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered.');
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  try {
    const user = await User.create({ name, email: normalizedEmail, passwordHash });
    return user;
  } catch (err) {
    if (err?.code === 11000) throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered.');
    throw err;
  }
}

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  return User.findById(user._id);
}

export async function updateMe(userId, patch) {
  const update = {};
  if (patch.name !== undefined) update.name = patch.name;
  for (const key of ['language', 'gradingMode', 'autoRead']) {
    if (patch[key] !== undefined) update[`settings.${key}`] = patch[key];
  }
  const user = await User.findByIdAndUpdate(userId, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  return user;
}

export function setSessionCookie(res, userId) {
  res.cookie(SESSION_COOKIE, signSession(userId), sessionCookieOptions());
}

export function clearSessionCookie(res) {
  const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
  res.clearCookie(SESSION_COOKIE, opts);
}

export function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    settings: {
      language: user.settings?.language ?? 'en-IN',
      gradingMode: user.settings?.gradingMode ?? 'balanced',
      autoRead: user.settings?.autoRead ?? false,
    },
  };
}

export { SESSION_DAYS };
