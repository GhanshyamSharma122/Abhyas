import { request } from './http';

export function loadSamples(): Promise<{ created: number }> {
  return request<{ created: number }>('/samples', { method: 'POST' });
}
