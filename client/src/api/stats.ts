import type { Stats } from '../types';
import { request } from './http';

export function getStats(): Promise<Stats> {
  return request<Stats>('/stats');
}
