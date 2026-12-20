import { inPreview, previewData } from "./preview";
import { recordServerTime } from "../lib/time";

interface SuccessEnvelope<T> {
  data: T;
  meta?: { serverTime?: string };
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    requestId?: string;
    details?: Record<string, string>;
  };
  meta?: { serverTime?: string };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly details?: Record<string, string>;

  constructor(status: number, payload?: ErrorEnvelope["error"]) {
    super(payload?.message || "Something went wrong");
    this.name = "ApiError";
    this.status = status;
    this.code = payload?.code || "HTTP_ERROR";
    this.requestId = payload?.requestId;
    this.details = payload?.details;
  }
}

export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (inPreview()) return previewData(path, init.method, init.body, headers) as T;
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
    credentials: "include",
    signal: init.signal ?? AbortSignal.timeout?.(init.body instanceof FormData ? 60000 : 30000),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => ({}))) as SuccessEnvelope<T> & ErrorEnvelope;
  if (payload.meta?.serverTime) recordServerTime(payload.meta.serverTime);
  if (!response.ok) {
    throw new ApiError(response.status, payload.error);
  }
  return payload.data;
}

/** Build a query string, skipping empty values. Arrays become comma lists. */
export function qs(params: Record<string, string | number | boolean | string[] | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) continue;
    search.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { method: "GET", signal }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    }),
  put: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};
