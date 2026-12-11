export const DEFAULT_API_BASE_URL = 'http://localhost:4000/api';
export const AUTH_TOKEN_STORAGE_KEY = 'event_booking_access_token';

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

interface BackendErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
  };
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const base =
    typeof configured === 'string' && configured.trim().length > 0
      ? configured.trim()
      : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

export function getStoredAccessToken(): string | null {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string): void {
  sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
}

export function clearStoredAccessToken(): void {
  sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
}

const DEFAULT_MESSAGES_BY_STATUS: Record<number, string> = {
  400: 'Please check your input and try again.',
  401: 'Your session is invalid or expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'This action conflicts with the current state.',
};

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  if (response.status >= 500) {
    return new ApiClientError(
      response.status,
      'INTERNAL_SERVER_ERROR',
      'Something went wrong on the server. Please try again later.',
    );
  }

  let payload: BackendErrorEnvelope | null = null;
  try {
    const contentType = response.headers.get('Content-Type') ?? '';
    if (contentType.includes('application/json')) {
      payload = (await response.json()) as BackendErrorEnvelope;
    }
  } catch {
    payload = null;
  }

  const code = payload?.error?.code ?? `HTTP_${response.status}`;
  const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
  const rawMessage = payload?.error?.message?.trim();

  const message =
    rawMessage ||
    DEFAULT_MESSAGES_BY_STATUS[response.status] ||
    'Request could not be completed.';

  return new ApiClientError(response.status, code, message, details);
}

export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export function getReadableApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.details.length > 0) {
      return `${error.message}: ${error.details.map((d) => d.message).join(', ')}`;
    }
    return error.message;
  }
  return fallback;
}

/**
 * Centralized JSON API client wrapping fetch with base URL resolution, Bearer auth injection,
 * normalized error payloads, and automatic session cleanup on 401 responses.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { skipAuth = false, headers: customHeaders, ...init } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has('Content-Type') && init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  } else if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = !skipAuth ? getStoredAccessToken() : null;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Please check your connection and try again.',
    );
  }

  if (!response.ok) {
    const normalizedError = await parseErrorResponse(response);
    if (response.status === 401 && !skipAuth) {
      clearStoredAccessToken();
      unauthorizedHandler?.();
    }
    throw normalizedError;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
