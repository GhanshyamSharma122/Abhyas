import type { Language, OcrJob } from '../types';
import { request, requestBlob } from './http';

export function transcribe(audio: Blob, language: Language): Promise<{ text: string }> {
  const fd = new FormData();
  fd.set('audio', audio, 'audio.wav');
  fd.set('language', language);
  return request<{ text: string }>('/transcriptions', { method: 'POST', formData: fd });
}

export function startOcr(image: Blob, language: Language): Promise<{ jobId: string }> {
  const fd = new FormData();
  fd.set('image', image, 'photo.jpg');
  fd.set('language', language);
  return request<{ jobId: string }>('/ocr-jobs', { method: 'POST', formData: fd });
}

export function getOcrJob(id: string): Promise<OcrJob> {
  return request<OcrJob>(`/ocr-jobs/${encodeURIComponent(id)}`);
}

export function fetchSpeech(input: { text: string; language: Language }, signal?: AbortSignal): Promise<Blob> {
  return requestBlob('/speech', { method: 'POST', body: input, signal });
}

export function translateText(input: {
  text: string;
  sourceLanguage: Language;
  targetLanguage: Language;
}): Promise<{ text: string; sourceLanguage: Language; targetLanguage: Language }> {
  return request('/translate', { method: 'POST', body: input });
}
