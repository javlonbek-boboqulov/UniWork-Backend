// Shared HTTP client for the UniWork backend.
//
// Every page talks to the API through this module, so the base URL, the
// bearer token, error parsing and the 401 logout live in one place.

const DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1";

export const TOKEN_KEY = "uniwork_token";
export const USER_KEY = "uniwork_user";

export function apiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  return (configured?.trim() || DEFAULT_API_URL).replace(/\/+$/, "");
}

// ---------------------------------------------------------------- session

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setSession(token: string, user?: unknown): void {
  localStorage.setItem(TOKEN_KEY, token);
  if (user !== undefined) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function setStoredUser(user: unknown): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getStoredUser<T>(): T | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// What happens after a 401 on an authenticated request. App.tsx replaces
// it with a router navigate; the default works outside the router too.
type UnauthorizedHandler = () => void;

function defaultUnauthorizedHandler(): void {
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

let unauthorizedHandler: UnauthorizedHandler = defaultUnauthorizedHandler;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler ?? defaultUnauthorizedHandler;
}

// ----------------------------------------------------------------- errors

// Shown to students and companies: no developer words such as "backend".
export const NETWORK_ERROR_MESSAGE =
  "Server bilan bog'lanib bo'lmadi. Internet aloqasini tekshirib, qayta urinib ko'ring.";

const STATUS_MESSAGES: Record<number, string> = {
  400: "So'rov noto'g'ri.",
  401: "Tizimga qayta kiring.",
  403: "Bu amal uchun ruxsat yo'q.",
  404: "Ma'lumot topilmadi.",
  409: "Amalni hozir bajarib bo'lmaydi.",
  422: "Kiritilgan ma'lumotlar noto'g'ri.",
  429: "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.",
};

export class ApiError extends Error {
  readonly status: number;
  readonly detail: unknown;
  /** Seconds from the Retry-After header (429), otherwise null. */
  readonly retryAfter: number | null;

  constructor(message: string, status: number, detail: unknown = null, retryAfter: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.retryAfter = retryAfter;
  }
}

type ValidationItem = { loc?: unknown; msg?: unknown };

// FastAPI 422: detail is a list of {loc: ["body", "email"], msg: "..."}.
export function formatValidationErrors(detail: unknown): string | null {
  if (!Array.isArray(detail) || detail.length === 0) return null;

  const lines = detail
    .map((item: ValidationItem) => {
      if (!item || typeof item.msg !== "string") return null;
      const loc = Array.isArray(item.loc) ? item.loc : [];
      const field = loc
        .filter((part) => !["body", "query", "path", "header"].includes(String(part)))
        .join(".");
      const msg = item.msg.replace(/^Value error, /, "");
      return field ? `${field}: ${msg}` : msg;
    })
    .filter((line): line is string => Boolean(line));

  return lines.length ? lines.join("; ") : null;
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

// ---------------------------------------------------------------- request

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as application/x-www-form-urlencoded (OAuth2 login). */
  form?: URLSearchParams;
  /** Sent as multipart/form-data (file uploads); the browser sets the boundary. */
  multipart?: FormData;
  /** Return the body as a Blob (a downloaded file) instead of JSON. */
  blob?: boolean;
  /** Use this token instead of the stored one; null sends no token. */
  token?: string | null;
  signal?: AbortSignal;
};

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token === undefined ? getToken() : options.token;
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;

  if (options.multipart) {
    body = options.multipart;
  } else if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = options.form;
  } else if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`, {
      method: options.method ?? (body === undefined ? "GET" : "POST"),
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0);
  }

  if (response.ok && options.blob) return (await response.blob()) as T;
  const data = await readBody(response);
  if (response.ok) return data as T;

  // Only FastAPI's JSON {"detail": ...} is shown to the user. A plain-text or
  // HTML body (a proxy error page, "Internal Server Error") is not.
  const detail = data && typeof data === "object" && "detail" in data ? (data as { detail: unknown }).detail : null;

  // A 401 on a request that carried a token means the session is gone
  // (expired, or revoked by a password change). A 401 without a token is a
  // wrong login and must not redirect. 403 never logs out: the backend
  // answers 403 for a wrong current password and for missing permissions.
  if (response.status === 401 && token) {
    clearSession();
    unauthorizedHandler();
  }

  const message =
    (typeof detail === "string" && detail.trim()) ||
    (response.status === 422 ? formatValidationErrors(detail) : null) ||
    STATUS_MESSAGES[response.status] ||
    `Server xatosi (${response.status}).`;

  const retryAfter = response.status === 429 ? parseRetryAfter(response.headers.get("Retry-After")) : null;

  throw new ApiError(message, response.status, detail, retryAfter);
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "json" | "form">) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, json?: unknown, options?: Omit<RequestOptions, "method" | "json">) =>
    apiRequest<T>(path, { ...options, method: "POST", json }),
  patch: <T>(path: string, json?: unknown, options?: Omit<RequestOptions, "method" | "json">) =>
    apiRequest<T>(path, { ...options, method: "PATCH", json }),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, "method" | "json" | "form">) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
  upload: <T>(path: string, data: FormData) => apiRequest<T>(path, { method: "POST", multipart: data }),
  /** A file behind authentication: fetched with the token, returned as a Blob. */
  file: (path: string) => apiRequest<Blob>(path, { method: "GET", blob: true }),
};

/**
 * Saves a fetched file. A download link is used instead of window.open:
 * opening a tab after an awaited request is blocked as a pop-up.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** File extension for a document content type. */
export function documentExtension(contentType: string): string {
  return { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" }[contentType] ?? "bin";
}

/** Human wording for a Retry-After value, e.g. "3 daqiqa" or "40 soniya". */
export function formatRetryAfter(seconds: number): string {
  if (seconds >= 60) return `${Math.ceil(seconds / 60)} daqiqa`;
  return `${Math.max(1, seconds)} soniya`;
}

/** errorMessage, but a 429 with Retry-After says how long to wait. */
export function errorMessageWithRetry(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status === 429 && error.retryAfter) {
    return `Juda ko'p muvaffaqiyatsiz urinish. ${formatRetryAfter(error.retryAfter)}dan keyin qayta urinib ko'ring.`;
  }
  return errorMessage(error, fallback);
}
