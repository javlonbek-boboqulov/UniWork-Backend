import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiError,
  NETWORK_ERROR_MESSAGE,
  TOKEN_KEY,
  USER_KEY,
  api,
  apiBaseUrl,
  apiRequest,
  errorMessageWithRetry,
  formatValidationErrors,
  setUnauthorizedHandler,
} from "./api";

class MemoryStorage {
  private items = new Map<string, string>();
  getItem(key: string) {
    return this.items.has(key) ? this.items.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value));
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  clear() {
    this.items.clear();
  }
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let onUnauthorized: ReturnType<typeof vi.fn<() => void>>;

function lastRequest() {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: url as string, init: init as RequestInit & { headers: Record<string, string> } };
}

async function catchError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error("expected the request to fail");
}

beforeEach(() => {
  vi.stubGlobal("localStorage", new MemoryStorage());
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  onUnauthorized = vi.fn<() => void>();
  setUnauthorizedHandler(onUnauthorized);
});

afterEach(() => {
  setUnauthorizedHandler(null);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("base URL", () => {
  it("defaults to the local backend", () => {
    vi.stubEnv("VITE_API_URL", "");
    expect(apiBaseUrl()).toBe("http://127.0.0.1:8000/api/v1");
  });

  it("uses VITE_API_URL without a trailing slash", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com/api/v1/");
    fetchMock.mockImplementation(async () => jsonResponse(200, []));

    await api.get("/tasks/");

    expect(lastRequest().url).toBe("https://api.example.com/api/v1/tasks/");
  });
});

describe("token", () => {
  it("adds the stored token as a bearer header", async () => {
    localStorage.setItem(TOKEN_KEY, "stored-token");
    fetchMock.mockImplementation(async () => jsonResponse(200, { id: 1 }));

    const data = await api.get<{ id: number }>("/users/me");

    expect(data).toEqual({ id: 1 });
    expect(lastRequest().init.headers.Authorization).toBe("Bearer stored-token");
  });

  it("sends no Authorization header without a token", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, {}));

    await api.get("/tasks/");

    expect(lastRequest().init.headers).not.toHaveProperty("Authorization");
  });

  it("lets a call pass its own token or none", async () => {
    localStorage.setItem(TOKEN_KEY, "stored-token");
    fetchMock.mockImplementation(async () => jsonResponse(200, {}));

    await api.get("/users/me", { token: "fresh-token" });
    expect(lastRequest().init.headers.Authorization).toBe("Bearer fresh-token");

    await api.post("/auth/register", {}, { token: null });
    expect(lastRequest().init.headers).not.toHaveProperty("Authorization");
  });

  it("sends JSON bodies and form bodies with the right content type", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, {}));

    await api.post("/tasks/", { title: "x" });
    expect(lastRequest().init.method).toBe("POST");
    expect(lastRequest().init.headers["Content-Type"]).toBe("application/json");
    expect(lastRequest().init.body).toBe('{"title":"x"}');

    const form = new URLSearchParams({ username: "a@b.c", password: "p" });
    await apiRequest("/auth/login", { method: "POST", form });
    expect(lastRequest().init.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(lastRequest().init.body).toBe(form);
  });

  it("returns undefined for 204 No Content", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));

    await expect(api.delete("/tasks/1")).resolves.toBeUndefined();
  });
});

describe("401", () => {
  it("clears the session and redirects when a token was sent", async () => {
    localStorage.setItem(TOKEN_KEY, "expired-token");
    localStorage.setItem(USER_KEY, '{"id":1}');
    fetchMock.mockImplementation(async () => jsonResponse(401, { detail: "Token yaroqsiz." }));

    const error = await catchError(api.get("/users/me"));

    expect(error.status).toBe(401);
    expect(error.message).toBe("Token yaroqsiz.");
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("does not redirect on a wrong login (no token sent)", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(401, { detail: "Email yoki parol noto'g'ri." }));

    const form = new URLSearchParams({ username: "a@b.c", password: "wrong" });
    const error = await catchError(apiRequest("/auth/login", { method: "POST", form, token: null }));

    expect(error.status).toBe(401);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe("403", () => {
  it("keeps the session: a wrong current password is not a logout", async () => {
    localStorage.setItem(TOKEN_KEY, "valid-token");
    localStorage.setItem(USER_KEY, '{"id":1}');
    fetchMock.mockImplementation(async () => jsonResponse(403, { detail: "Joriy parol noto'g'ri." }));

    const error = await catchError(api.post("/users/me/password", { current_password: "x", new_password: "y" }));

    expect(error.status).toBe(403);
    expect(error.message).toBe("Joriy parol noto'g'ri.");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("valid-token");
    expect(localStorage.getItem(USER_KEY)).toBe('{"id":1}');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe("422", () => {
  const detail = [
    { type: "string_too_short", loc: ["body", "password"], msg: "String should have at least 8 characters" },
    { type: "value_error", loc: ["body", "email"], msg: "Value error, invalid email" },
  ];

  it("turns the validation list into readable text", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(422, { detail }));

    const error = await catchError(api.post("/auth/register", {}));

    expect(error.status).toBe(422);
    expect(error.message).toBe("password: String should have at least 8 characters; email: invalid email");
    expect(error.detail).toEqual(detail);
  });

  it("falls back to a generic message for an unknown shape", () => {
    expect(formatValidationErrors([])).toBeNull();
    expect(formatValidationErrors("oops")).toBeNull();
    expect(formatValidationErrors([{ loc: ["body"], msg: "Field required" }])).toBe("Field required");
  });

  it("uses a string detail as is", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(422, { detail: "Noto'g'ri qiymat." }));

    const error = await catchError(api.post("/tasks/", {}));

    expect(error.message).toBe("Noto'g'ri qiymat.");
  });
});

describe("429", () => {
  it("returns the detail and the Retry-After seconds", async () => {
    fetchMock.mockImplementation(async () => 
      jsonResponse(429, { detail: "Juda ko'p urinish." }, { "Retry-After": "120" })
    );

    const error = await catchError(apiRequest("/auth/login", { method: "POST", token: null }));

    expect(error.status).toBe(429);
    expect(error.message).toBe("Juda ko'p urinish.");
    expect(error.retryAfter).toBe(120);
  });

  it("says how long to wait when Retry-After is known", () => {
    const withWait = new ApiError("Juda ko'p urinish.", 429, null, 840);
    expect(errorMessageWithRetry(withWait, "x")).toBe(
      "Juda ko'p muvaffaqiyatsiz urinish. 14 daqiqadan keyin qayta urinib ko'ring."
    );
    const withoutWait = new ApiError("Juda ko'p urinish.", 429);
    expect(errorMessageWithRetry(withoutWait, "x")).toBe("Juda ko'p urinish.");
    expect(errorMessageWithRetry(new ApiError("Joriy parol noto'g'ri.", 403), "x")).toBe("Joriy parol noto'g'ri.");
  });

  it("leaves retryAfter null without the header", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(429, { detail: "Juda ko'p urinish." }));

    const error = await catchError(api.get("/tasks/"));

    expect(error.retryAfter).toBeNull();
  });
});

describe("other failures", () => {
  it("shows the backend message for a 409", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(409, { detail: "Qabul qilingan arizasi bor topshiriqni o'chirib bo'lmaydi." }));

    const error = await catchError(api.delete("/tasks/5"));

    expect(error.status).toBe(409);
    expect(error.message).toBe("Qabul qilingan arizasi bor topshiriqni o'chirib bo'lmaydi.");
  });

  it("uses a status message when there is no detail", async () => {
    fetchMock.mockImplementation(async () => new Response("Internal Server Error", { status: 500 }));

    const error = await catchError(api.get("/tasks/"));

    expect(error.message).toBe("Server xatosi (500).");
  });

  it("reports a network failure as status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await catchError(api.get("/tasks/"));

    expect(error.status).toBe(0);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
  });
});
