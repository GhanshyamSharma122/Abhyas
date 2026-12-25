import type { User, UserPatch } from '../types';
import { request } from './http';

type UserResponse = { user: User };

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };

export async function getMe(): Promise<User> {
  const out = await request<UserResponse>('/auth/me', { skipAuthRedirect: true });
  return out.user;
}

export async function login(input: LoginInput): Promise<User> {
  const out = await request<UserResponse>('/auth/login', {
    method: 'POST',
    body: input,
    skipAuthRedirect: true,
  });
  return out.user;
}

export async function register(input: RegisterInput): Promise<User> {
  const out = await request<UserResponse>('/auth/register', {
    method: 'POST',
    body: input,
    skipAuthRedirect: true,
  });
  return out.user;
}

export async function logout(): Promise<void> {
  await request<void>('/auth/logout', { method: 'POST', skipAuthRedirect: true });
}

export async function updateMe(patch: UserPatch): Promise<User> {
  const out = await request<UserResponse>('/auth/me', { method: 'PATCH', body: patch });
  return out.user;
}
