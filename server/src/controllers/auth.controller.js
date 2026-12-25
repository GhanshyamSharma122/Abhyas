import * as authService from '../services/auth.service.js';
import { respond } from '../utils/respond.js';

export async function register(req, res) {
  const user = await authService.register(req.valid.body);
  authService.setSessionCookie(res, user._id);
  return respond(res, { user: authService.publicUser(user) }, 201);
}

export async function login(req, res) {
  const user = await authService.login(req.valid.body);
  authService.setSessionCookie(res, user._id);
  return respond(res, { user: authService.publicUser(user) }, 200);
}

export function logout(_req, res) {
  authService.clearSessionCookie(res);
  return res.status(204).end();
}

export function me(req, res) {
  return respond(res, { user: authService.publicUser(req.user) });
}

export async function patchMe(req, res) {
  const user = await authService.updateMe(req.user._id, req.valid.body);
  return respond(res, { user: authService.publicUser(user) });
}
