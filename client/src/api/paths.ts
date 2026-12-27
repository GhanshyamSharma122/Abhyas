import type {
  InputMode,
  Language,
  LearningPath,
  PathExplainResult,
  PathLevel,
  PathQuizResult,
  PathStep,
  PathSummary,
} from '../types';
import { request } from './http';

export function listPaths(): Promise<PathSummary[]> {
  return request<PathSummary[]>('/paths');
}

export function createPath(input: {
  topic: string;
  level: PathLevel;
  language: Language;
}): Promise<LearningPath> {
  return request<LearningPath>('/paths', { method: 'POST', body: input });
}

export function getPath(id: string): Promise<LearningPath> {
  return request<LearningPath>(`/paths/${encodeURIComponent(id)}`);
}

export function deletePath(id: string): Promise<void> {
  return request<void>(`/paths/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function openPathStep(
  id: string,
  stepIndex: number,
): Promise<{ step: PathStep; path: LearningPath }> {
  return request<{ step: PathStep; path: LearningPath }>(
    `/paths/${encodeURIComponent(id)}/steps/${stepIndex}/open`,
    { method: 'POST' },
  );
}

export function submitPathStepQuiz(
  id: string,
  stepIndex: number,
  answers: number[],
): Promise<PathQuizResult> {
  return request<PathQuizResult>(
    `/paths/${encodeURIComponent(id)}/steps/${stepIndex}/quiz`,
    { method: 'POST', body: { answers } },
  );
}

export function submitPathStepExplain(
  id: string,
  stepIndex: number,
  input: { userAnswer: string; inputMode: InputMode },
): Promise<PathExplainResult> {
  return request<PathExplainResult>(
    `/paths/${encodeURIComponent(id)}/steps/${stepIndex}/explain`,
    { method: 'POST', body: input },
  );
}
