import type {
  InputMode,
  Language,
  PathLevel,
  TutorPhase,
  TutorSession,
  TutorSessionSummary,
} from '../types';
import { request } from './http';

export type TutorCommand = 'harder' | 'easier' | 'just_tell_me';

export function listTutorSessions(): Promise<TutorSessionSummary[]> {
  return request<TutorSessionSummary[]>('/tutor');
}

export function createTutorSession(input: {
  topic: string;
  level: PathLevel;
  language: Language;
}): Promise<TutorSession> {
  return request<TutorSession>('/tutor', { method: 'POST', body: input });
}

export function getTutorSession(id: string): Promise<TutorSession> {
  return request<TutorSession>(`/tutor/${encodeURIComponent(id)}`);
}

export function deleteTutorSession(id: string): Promise<void> {
  return request<void>(`/tutor/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function answerTutorSession(
  id: string,
  input: { answer: string; inputMode: InputMode },
): Promise<TutorSession> {
  return request<TutorSession>(`/tutor/${encodeURIComponent(id)}/answer`, {
    method: 'POST',
    body: input,
  });
}

export function commandTutorSession(id: string, command: TutorCommand): Promise<TutorSession> {
  return request<TutorSession>(`/tutor/${encodeURIComponent(id)}/command`, {
    method: 'POST',
    body: { command },
  });
}

export function resumeTutorSession(state: string): Promise<TutorSession> {
  return request<TutorSession>('/tutor/resume', { method: 'POST', body: { state } });
}

export type { TutorPhase };
