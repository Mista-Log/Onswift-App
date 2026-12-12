/**
 * Users never see the browser's raw "Failed to fetch" (or Safari's "Load failed"): requests that
 * get no usable answer fail with a NetworkError carrying plain wording, and the raw text goes to
 * the console only.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NetworkError, isNetworkError, publicFetch, secureFetch, secureStream, userErrorMessage } from "./apiClient";

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, "onLine", { value: online, configurable: true });

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  localStorage.setItem("onswift_access", "token");
  setOnline(true);
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  delete (navigator as unknown as { onLine?: boolean }).onLine;
});

const failWith = (err: unknown) => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(err));

describe("requests that get no answer", () => {
  it("replace 'Failed to fetch' with a plain message, and log the original", async () => {
    const raw = new TypeError("Failed to fetch");
    failWith(raw);

    const err = await secureFetch("/api/v2/tasks/", { method: "POST" }).catch((e) => e);

    expect(err).toBeInstanceOf(NetworkError);
    expect(err.message).toBe("We can't reach OnSwift right now. Please try again in a few minutes.");
    expect(err.message).not.toMatch(/failed to fetch/i);
    expect(isNetworkError(err)).toBe(true); // existing "slow connection" handling still applies
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("/api/v2/tasks/"), raw);
  });

  it("say the user is offline when they are", async () => {
    setOnline(false);
    failWith(new TypeError("Load failed"));
    const err = await publicFetch("/api/v1/auth/login/", { method: "POST" }).catch((e) => e);
    expect(err.message).toBe("You're offline. Check your internet connection and try again.");
  });

  it("say the server is slow when the request times out", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) =>
          init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
        ),
      ),
    );
    const pending = publicFetch("/api/slow/", { method: "POST" }).catch((e) => e);
    await vi.advanceTimersByTimeAsync(30_000);
    const err = await pending;
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.message).toBe("OnSwift is taking too long to respond. Please try again.");
  });

  it("leave a stop the user asked for as a plain abort", async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException("aborted", "AbortError");
    failWith(abort);
    const err = await secureStream("/api/agent/chat/", { method: "POST", signal: controller.signal }).catch((e) => e);
    expect(err).toBe(abort);
  });

  it("the Agent's stream gets the same plain message", async () => {
    failWith(new TypeError("Failed to fetch"));
    const err = await secureStream("/api/agent/chat/", { method: "POST" }).catch((e) => e);
    expect(err).toBeInstanceOf(NetworkError);
  });
});

describe("userErrorMessage", () => {
  it("shows our own and the server's messages as they are", () => {
    expect(userErrorMessage(new Error("Invalid email or password"), "fallback")).toBe("Invalid email or password");
  });

  it("shows a NetworkError's plain message", () => {
    expect(userErrorMessage(new NetworkError("We can't reach OnSwift right now."), "fallback")).toBe(
      "We can't reach OnSwift right now.",
    );
  });

  it("never shows the browser's raw network text, whatever the error type", () => {
    for (const raw of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."]) {
      const shown = userErrorMessage(new Error(raw), "fallback");
      expect(shown).not.toBe(raw);
      expect(shown).toMatch(/can't reach OnSwift|offline/);
    }
  });

  it("hides technical errors, such as reading an HTML 500 page as JSON", () => {
    expect(userErrorMessage(new SyntaxError("Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON"), "Couldn't save.")).toBe(
      "Couldn't save.",
    );
    expect(userErrorMessage(new TypeError("Cannot read properties of undefined"), "Couldn't save.")).toBe("Couldn't save.");
    expect(userErrorMessage(undefined, "Couldn't save.")).toBe("Couldn't save.");
    expect(userErrorMessage(new Error("No access token"), "Couldn't save.")).toBe("Couldn't save.");
  });
});
