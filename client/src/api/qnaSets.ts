import type {
  CreateQnaPayload,
  CreateResult,
  FollowUpGradeResult,
  ListParams,
  ListResult,
  PdfSetFields,
  QnaAttempt,
  QnaAttemptInput,
  QnaAttemptResult,
  QnaPatch,
  QnaSet,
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

export function listQnaSets(params: ListParams = {}): Promise<ListResult<SetSummary>> {
  return requestList<SetSummary>(`/qna-sets${queryString({ ...params })}`);
}

export function getQnaSet(id: string): Promise<QnaSet> {
  return request<QnaSet>(`/qna-sets/${encodeURIComponent(id)}`);
}

export async function createQnaSet(payload: CreateQnaPayload): Promise<CreateResult<QnaSet>> {
  const out = await request<QnaSet | { jobId: string }>('/qna-sets', { method: 'POST', body: payload });
  return 'jobId' in out ? { status: 'queued', jobId: out.jobId } : { status: 'created', set: out };
}

export async function createQnaSetFromPdf(fields: PdfSetFields): Promise<{ jobId: string }> {
  return request<{ jobId: string }>('/qna-sets', { method: 'POST', formData: pdfFormData(fields) });
}

export function patchQnaSet(id: string, patch: QnaPatch): Promise<QnaSet> {
  return request<QnaSet>(`/qna-sets/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch });
}

export function deleteQnaSet(id: string): Promise<void> {
  return request<void>(`/qna-sets/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function addQnaQuestions(id: string, payload: { count: number }): Promise<{ jobId: string }> {
  return request<{ jobId: string }>(`/qna-sets/${encodeURIComponent(id)}/questions`, {
    method: 'POST',
    body: payload,
  });
}

export function submitQnaAttempt(setId: string, input: QnaAttemptInput): Promise<QnaAttemptResult> {
  return request<QnaAttemptResult>(`/qna-sets/${encodeURIComponent(setId)}/attempts`, {
    method: 'POST',
    body: input,
  });
}

export function listQnaAttempts(setId: string): Promise<QnaAttempt[]> {
  return request<QnaAttempt[]>(`/qna-sets/${encodeURIComponent(setId)}/attempts`);
}

export function requestFollowUp(setId: string, payload: { questionId: string; missedPoint: string }): Promise<{ question: string }> {
  return request<{ question: string }>(`/qna-sets/${encodeURIComponent(setId)}/follow-up`, {
    method: 'POST',
    body: payload,
  });
}

export function gradeFollowUp(
  setId: string,
  payload: { followUp: string; missedPoint: string; userAnswer: string },
): Promise<FollowUpGradeResult> {
  return request<FollowUpGradeResult>(`/qna-sets/${encodeURIComponent(setId)}/follow-up/grade`, {
    method: 'POST',
    body: payload,
  });
}
