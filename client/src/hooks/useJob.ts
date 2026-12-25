import { useQuery } from '@tanstack/react-query';
import { getGenerationJob } from '../api/jobs';
import { getOcrJob } from '../api/media';
import type { GenerationJob, JobStatus, OcrJob } from '../types';

const POLL_MS = 1000;

function isRunning(status: JobStatus): boolean {
  return status === 'queued' || status === 'running';
}

/** Poll a generation job every second until it is done or failed. */
export function useGenerationJob(jobId: string | null | undefined) {
  return useQuery<GenerationJob>({
    queryKey: ['job', jobId],
    queryFn: () => getGenerationJob(jobId as string),
    enabled: Boolean(jobId),
    retry: false,
    staleTime: 0,
    refetchInterval: (query) => {
      if (query.state.status === 'error') return false;
      const data = query.state.data;
      if (!data) return POLL_MS;
      return isRunning(data.status) ? POLL_MS : false;
    },
  });
}

/** Poll a photo OCR job every second until it is done or failed. */
export function useOcrJob(jobId: string | null | undefined) {
  return useQuery<OcrJob>({
    queryKey: ['job', jobId],
    queryFn: () => getOcrJob(jobId as string),
    enabled: Boolean(jobId),
    retry: false,
    staleTime: 0,
    refetchInterval: (query) => {
      if (query.state.status === 'error') return false;
      const data = query.state.data;
      if (!data) return POLL_MS;
      return isRunning(data.status) ? POLL_MS : false;
    },
  });
}
