import type { GenerationJob } from '../types';
import { request } from './http';

export function getGenerationJob(id: string): Promise<GenerationJob> {
  return request<GenerationJob>(`/generation-jobs/${encodeURIComponent(id)}`);
}
