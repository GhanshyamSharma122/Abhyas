import type { Mistake, MistakePatch } from '../types';
import { request } from './http';

export function listMistakes(): Promise<Mistake[]> {
  return request<Mistake[]>('/mistakes');
}

export function patchMistake(id: string, patch: MistakePatch): Promise<Mistake> {
  return request<Mistake>(`/mistakes/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch });
}

export function deleteMistake(id: string): Promise<void> {
  return request<void>(`/mistakes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
