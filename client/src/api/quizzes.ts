import type {
  CreateQuizPayload,
  CreateResult,
  ListParams,
  ListResult,
  PdfSetFields,
  QuizAttemptAnswerInput,
  QuizAttemptResult,
  QuizPatch,
  QuizSet,
  SetSummary,
} from '../types';
import { queryString, request, requestList } from './http';

function pdfFormData(fields: PdfSetFields): FormData {
  const fd = new FormData();
  fd.set('title', fields.title);
  fd.set('subject', fields.subject);
  fd.set('level', fields.level);
  fd.set('language', fields.language);
  fd.set('count', String(fields.count));
  fd.set('sourceType', 'pdf');
  fd.set('file', fields.file, fields.file.name || 'source.pdf');
  return fd;
}

export function listQuizzes(params: ListParams = {}): Promise<ListResult<SetSummary>> {
  return requestList<SetSummary>(`/quizzes${queryString({ ...params })}`);
}

export function getQuiz(id: string): Promise<QuizSet> {
  return request<QuizSet>(`/quizzes/${encodeURIComponent(id)}`);
}

export async function createQuiz(payload: CreateQuizPayload): Promise<CreateResult<QuizSet>> {
  const out = await request<QuizSet | { jobId: string }>('/quizzes', { method: 'POST', body: payload });
  return 'jobId' in out ? { status: 'queued', jobId: out.jobId } : { status: 'created', set: out };
}

export async function createQuizFromPdf(fields: PdfSetFields): Promise<{ jobId: string }> {
  return request<{ jobId: string }>('/quizzes', { method: 'POST', formData: pdfFormData(fields) });
}

export function patchQuiz(id: string, patch: QuizPatch): Promise<QuizSet> {
  return request<QuizSet>(`/quizzes/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch });
}

export function deleteQuiz(id: string): Promise<void> {
  return request<void>(`/quizzes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function addQuizQuestions(id: string, payload: { count: number }): Promise<{ jobId: string }> {
  return request<{ jobId: string }>(`/quizzes/${encodeURIComponent(id)}/questions`, {
    method: 'POST',
    body: payload,
  });
}

export function submitQuizAttempt(id: string, answers: QuizAttemptAnswerInput[]): Promise<QuizAttemptResult> {
  return request<QuizAttemptResult>(`/quizzes/${encodeURIComponent(id)}/attempts`, {
    method: 'POST',
    body: { answers },
  });
}
