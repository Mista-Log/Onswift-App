// src/api/apiClient.ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// ---------- helpers ----------

const FETCH_TIMEOUT_MS = 30_000;

/**
 * A request that got no usable answer from the server: offline, the server down or overloaded, or
 * an error page the browser can't read (e.g. a 500 from the host without CORS headers). The browser
 * only says "Failed to fetch" / "Load failed" / "NetworkError…" then, which means nothing to users,
 * so that text goes to the console and this error carries a message that is safe to show.
 * It is still a TypeError, so `isNetworkError` and existing checks keep working.
 */
export class NetworkError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

function networkProblemMessage(): string {
  return isOffline()
    ? "You're offline. Check your internet connection and try again."
    : "We can't reach OnSwift right now. Please try again in a few minutes.";
}

/** Turn the browser's raw fetch failure into a NetworkError; a caller's own abort stays as it is. */
function toNetworkError(err: unknown, url: string, callerSignal?: AbortSignal | null, timedOut = false): unknown {
  if (callerSignal?.aborted) return err; // the user stopped it (e.g. the Agent's Stop button)
  console.warn(`Request to ${url} failed:`, err);
  if (timedOut) return new NetworkError("OnSwift is taking too long to respond. Please try again.");
  if (err instanceof TypeError || (err instanceof DOMException && err.name === "AbortError")) {
    return new NetworkError(networkProblemMessage());
  }
  return err;
}

const BROWSER_NETWORK_TEXT = /failed to fetch|load failed|networkerror|network request failed/i;

/**
 * The message to show a user for a caught error. Messages written for users (our own, or the
 * server's) pass through; technical ones (browser fetch errors, JSON parse errors from an HTML
 * error page, code errors) are logged to the console and replaced with `fallback`.
 */
export function userErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof NetworkError) return err.message;
  if (err instanceof Error && BROWSER_NETWORK_TEXT.test(err.message)) {
    console.warn(err);
    return networkProblemMessage();
  }
  if (
    !(err instanceof Error) ||
    !err.message ||
    err instanceof TypeError ||
    err instanceof SyntaxError ||
    err instanceof RangeError ||
    err.name === "AbortError" ||
    /no access token/i.test(err.message)
  ) {
    if (err) console.error(err);
    return fallback;
  }
  return err.message;
}

function fetchWithTimeout(url: string, options: RequestInit): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  const signal = options.signal
    ? anySignal([options.signal as AbortSignal, controller.signal])
    : controller.signal;
  return fetch(url, { ...options, signal })
    .catch((err) => {
      throw toNetworkError(err, url, options.signal, timedOut);
    })
    .finally(() => clearTimeout(timer));
}

// Combines multiple AbortSignals — aborts as soon as any one fires.
function anySignal(signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const s of signals) {
    if (s.aborted) { controller.abort(s.reason); break; }
    s.addEventListener("abort", () => controller.abort(s.reason), { once: true });
  }
  return controller.signal;
}

/** Returns true for network-level failures (no response received from server). */
export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError || (err instanceof DOMException && err.name === "AbortError");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Remove only auth session keys — never wipe user prefs/progress. */
function clearAuthStorage() {
  localStorage.removeItem("onswift_access");
  localStorage.removeItem("onswift_refresh");
  localStorage.removeItem("onswift_user");
}

// ---------- public fetch ----------

export const publicFetch = async (endpoint: string, options: RequestInit = {}): Promise<Response> => {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetchWithTimeout(`${API_BASE_URL}${endpoint}`, { ...options, headers });
};

// ---------- secure fetch ----------

export const secureFetch = async (
  endpoint: string,
  options: RequestInit = {},
  _retryCount = 0
): Promise<Response> => {
  let token = localStorage.getItem("onswift_access");

  if (!token) {
    console.warn("No access token found");
    const publicPaths = ['/', '/login', '/signup', '/signup/talent', '/signup/creator', '/forgot-password', '/reset-password'];
    const isPublicPage = publicPaths.some((p) => window.location.pathname.includes(p));
    if (!isPublicPage) {
      clearAuthStorage();
      window.location.href = '/login';
    }
    throw new Error("No access token");
  }

  const setHeaders = (t: string | null) => {
    const headers = new Headers(options.headers);
    if (t) headers.set("Authorization", `Bearer ${t}`);
    if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  };

  const isGet = !options.method || options.method.toUpperCase() === "GET";

  let response: Response;
  try {
    response = await fetchWithTimeout(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: setHeaders(token),
    });
  } catch (err) {
    // Retry GET requests on network failure (safe — read-only).
    // Mutations are NOT retried — they may have already reached the server.
    if (isGet && _retryCount < 2) {
      await sleep(1_000 * Math.pow(2, _retryCount)); // 1s, then 2s
      return secureFetch(endpoint, options, _retryCount + 1);
    }
    throw err;
  }

  // 401 — attempt token refresh then replay
  if (response.status === 401) {
    const refreshToken = localStorage.getItem("onswift_refresh");
    const publicPaths = ['/', '/login', '/signup', '/signup/talent', '/signup/creator'];
    const isPublicPage = publicPaths.some((p) => window.location.pathname.includes(p));

    if (refreshToken) {
      try {
        const refreshRes = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/token/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh: refreshToken }),
        });

        if (refreshRes.ok) {
          const data = await refreshRes.json();
          localStorage.setItem("onswift_access", data.access);
          response = await fetchWithTimeout(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: setHeaders(data.access),
          });
        } else {
          console.warn("Token refresh failed, redirecting to login");
          clearAuthStorage();
          if (!isPublicPage) window.location.href = '/login';
        }
      } catch (refreshError) {
        console.error("Token refresh error:", refreshError);
        clearAuthStorage();
        if (!isPublicPage) window.location.href = '/login';
      }
    } else {
      console.warn("No refresh token found, redirecting to login");
      clearAuthStorage();
      if (!isPublicPage) window.location.href = '/login';
    }
  }

  return response;
};

// ---------- secure stream ----------

/**
 * Like secureFetch, for long-lived streaming responses (the Agent's server-sent events).
 * Differences: no 30 s timeout (a reply can legitimately run ~90 s; the caller aborts via
 * options.signal) and no network retry (the request is a POST and may have reached the server).
 * A 401 still refreshes the token and replays once, since nothing has streamed yet.
 */
export const secureStream = async (endpoint: string, options: RequestInit = {}): Promise<Response> => {
  const token = localStorage.getItem("onswift_access");
  if (!token) throw new Error("No access token");

  const send = (t: string) => {
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${t}`);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const url = `${API_BASE_URL}${endpoint}`;
    return fetch(url, { ...options, headers }).catch((err) => {
      throw toNetworkError(err, url, options.signal);
    });
  };

  const response = await send(token);
  if (response.status !== 401) return response;

  const refreshToken = localStorage.getItem("onswift_refresh");
  if (!refreshToken) {
    clearAuthStorage();
    return response;
  }
  try {
    const refreshRes = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
    });
    if (!refreshRes.ok) {
      clearAuthStorage();
      return response;
    }
    const data = await refreshRes.json();
    localStorage.setItem("onswift_access", data.access);
    return await send(data.access);
  } catch {
    clearAuthStorage();
    return response;
  }
};
