const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

async function parseError(response: Response): Promise<ApiError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const raw = (payload as { message?: unknown } | null)?.message;
  let message: string;
  if (Array.isArray(raw)) message = raw.map(String).join(' ');
  else if (typeof raw === 'string') message = raw;
  else if (response.status === 429) message = 'Too many requests. Please wait a moment and try again.';
  else if (response.status >= 500) message = 'The studio service is unavailable right now. Please try again.';
  else message = `Request failed (${response.status}).`;
  return new ApiError(message, response.status, payload);
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, headers: inputHeaders, ...rest } = options;
  const headers = new Headers(inputHeaders);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers,
      credentials: 'include',
      cache: 'no-store',
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the ATELIER ZERO service. Check your connection and try again.', 0);
  }
  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { credentials: 'include', cache: 'no-store' });
  } catch {
    throw new ApiError('Cannot reach the ATELIER ZERO service.', 0);
  }
  if (!response.ok) throw await parseError(response);
  return response.blob();
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
