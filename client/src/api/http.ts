import { en } from '../i18n/en';
import type { ListMeta, ListResult } from '../types';

export const UNAUTHORIZED_EVENT = 'abhyas:unauthorized';

export type ApiErrorDetail = { field: string; message: string };

export class ApiError extends Error {
  status: number;
  code: string;
  details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type RequestOptions = {
  method?: string;
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  /** Do not send the global 401 event (used by the auth endpoints themselves). */
  skipAuthRedirect?: boolean;
};

function notifyUnauthorized(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: string }).name === 'AbortError';
}

async function rawFetch(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  try {
    return await fetch(`/api/v1${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body,
      signal: options.signal,
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw new ApiError(0, 'NETWORK_ERROR', en.errors.network);
  }
}

async function errorFromResponse(res: Response, skipAuthRedirect?: boolean): Promise<ApiError> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // Not JSON (for example a proxy error page).
  }
  const shape = payload as { error?: { code?: unknown; message?: unknown; details?: unknown } } | null;
  const e = shape?.error;
  const code = typeof e?.code === 'string' ? e.code : 'INTERNAL';
  const message = typeof e?.message === 'string' && e.message ? e.message : en.errors.generic;
  const details: ApiErrorDetail[] = Array.isArray(e?.details)
    ? e.details
        .filter((d): d is { field?: unknown; message?: unknown } => typeof d === 'object' && d !== null)
        .map((d) => ({
          field: typeof d.field === 'string' ? d.field : 'body',
          message: typeof d.message === 'string' ? d.message : message,
        }))
    : [];
  const err = new ApiError(res.status, code, message, details);
  if (res.status === 401 && !skipAuthRedirect && code === 'UNAUTHENTICATED') {
    notifyUnauthorized();
  }
  return err;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await rawFetch(path, options);
  if (res.status === 204) return undefined as T;
  if (!res.ok) throw await errorFromResponse(res, options.skipAuthRedirect);
  const payload = (await res.json().catch(() => null)) as { data?: T } | null;
  return payload?.data as T;
}

export async function requestList<T>(path: string, options: RequestOptions = {}): Promise<ListResult<T>> {
  const res = await rawFetch(path, options);
  if (!res.ok) throw await errorFromResponse(res, options.skipAuthRedirect);
  const payload = (await res.json().catch(() => null)) as { data?: T[]; meta?: ListMeta } | null;
  const data = Array.isArray(payload?.data) ? payload.data : [];
  const meta = payload?.meta ?? { page: 1, limit: 50, total: data.length };
  return { data, meta };
}

export async function requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const res = await rawFetch(path, options);
  if (!res.ok) throw await errorFromResponse(res, options.skipAuthRedirect);
  return res.blob();
}

/** Build a query string from optional params, skipping undefined and empty values. */
export function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

/** Human-readable message for any thrown value. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return en.errors.generic;
}

/** Map server validation details to field errors (first message per field). */
export function fieldErrors(err: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (err instanceof ApiError) {
    for (const d of err.details) {
      if (!(d.field in map)) map[d.field] = d.message;
    }
  }
  return map;
}

/** True when a query failed because the user is not logged in. */
export function isUnauthenticated(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401 && err.code === 'UNAUTHENTICATED';
}

/** True when the server said the resource does not exist or is not owned by the user. */
export function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && err.code === 'NOT_FOUND';
}
