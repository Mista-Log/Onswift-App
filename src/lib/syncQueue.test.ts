import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";

const secureFetch = vi.fn();
vi.mock("@/api/apiClient", () => ({ secureFetch: (...a: unknown[]) => secureFetch(...a) }));

const toast = vi.hoisted(() => ({ error: vi.fn(), warning: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import {
  queueStatusChange,
  pendingStatusOf,
  applyPendingStatuses,
  onSyncResult,
  flush,
  retryFailed,
  useSyncStatus,
  MAX_SERVER_ATTEMPTS,
  MAX_AGE_MS,
  __resetSyncQueueForTests,
  __reloadSyncQueueFromStorageForTests,
  type SyncResult,
} from "./syncQueue";

const STORAGE_KEY = "onswift_cache_sync_queue";
const ok = () => ({ ok: true, status: 200 });
const status = (code: number) => ({ ok: false, status: code });

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, "onLine", { value: online, configurable: true });

const storedQueue = () => JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
const sentBody = (call: number) => JSON.parse(secureFetch.mock.calls[call][1].body);
const signIn = (id = "u1") => {
  localStorage.setItem("onswift_access", "token");
  localStorage.setItem("onswift_user", JSON.stringify({ id }));
};
const collect = () => {
  const results: SyncResult[] = [];
  onSyncResult((r) => results.push(r));
  return results;
};

/** A change as another tab (or an older session) would have stored it. */
const storedChange = (id: string, extra: Record<string, unknown> = {}) => ({
  key: `task-status:${id}`,
  method: "PATCH",
  url: `/api/v2/tasks/${id}/`,
  body: { status: "completed" },
  meta: { kind: "task", id, status: "completed" },
  version: `v-${id}`,
  attempts: 0,
  queuedAt: Date.now(),
  ...extra,
});

beforeEach(() => {
  vi.useFakeTimers();
  secureFetch.mockReset();
  secureFetch.mockResolvedValue(ok());
  Object.values(toast).forEach((f) => f.mockReset());
  localStorage.clear();
  signIn();
  setOnline(true);
  __resetSyncQueueForTests();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (navigator as unknown as { onLine?: boolean }).onLine;
});

describe("syncQueue: basics", () => {
  it("sends a status change in the background and clears it once accepted", async () => {
    const results = collect();

    queueStatusChange("task", "t1", "in-progress");
    expect(pendingStatusOf("task", "t1")).toBe("in-progress"); // visible immediately

    await vi.advanceTimersByTimeAsync(0);
    expect(secureFetch).toHaveBeenCalledWith("/api/v2/tasks/t1/", {
      method: "PATCH",
      body: JSON.stringify({ status: "in-progress" }),
    });
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(storedQueue()).toEqual([]);
    expect(results).toEqual([{ ok: true, kind: "task", id: "t1", status: "in-progress" }]);
  });

  it("uses the personal-tasks endpoint for personal tasks", async () => {
    queueStatusChange("personal", "p1", "completed");
    await vi.advanceTimersByTimeAsync(0);
    expect(secureFetch.mock.calls[0][0]).toBe("/api/v2/personal-tasks/p1/");
  });

  it("keeps changes on the device while offline and collapses repeats into the latest", () => {
    setOnline(false);
    queueStatusChange("task", "t1", "in-progress");
    queueStatusChange("task", "t1", "completed");
    queueStatusChange("task", "t1", "planning");

    expect(secureFetch).not.toHaveBeenCalled();
    expect(storedQueue()).toHaveLength(1);
    expect(pendingStatusOf("task", "t1")).toBe("planning");
  });

  it("survives a page reload and sends once the connection is back", async () => {
    setOnline(false);
    queueStatusChange("task", "t1", "completed");

    __reloadSyncQueueFromStorageForTests(); // like refreshing the page
    expect(pendingStatusOf("task", "t1")).toBe("completed");

    setOnline(true);
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);

    expect(secureFetch).toHaveBeenCalledTimes(1);
    expect(storedQueue()).toEqual([]);
  });

  it("retries after a network failure with backoff and keeps the change meanwhile", async () => {
    secureFetch.mockRejectedValueOnce(new Error("network down")).mockResolvedValue(ok());

    queueStatusChange("task", "t1", "in-progress");
    await vi.advanceTimersByTimeAsync(0);
    expect(secureFetch).toHaveBeenCalledTimes(1);
    expect(pendingStatusOf("task", "t1")).toBe("in-progress"); // still saved locally

    await vi.advanceTimersByTimeAsync(1000);
    expect(secureFetch).toHaveBeenCalledTimes(2);
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
  });

  it("retries on server errors", async () => {
    secureFetch.mockResolvedValueOnce(status(503)).mockResolvedValue(ok());

    queueStatusChange("task", "t1", "completed");
    await vi.advanceTimersByTimeAsync(0);
    expect(pendingStatusOf("task", "t1")).toBe("completed");

    await vi.advanceTimersByTimeAsync(1000);
    expect(secureFetch).toHaveBeenCalledTimes(2);
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
  });

  it("drops a change the server refuses and reports it, without retrying", async () => {
    secureFetch.mockResolvedValue(status(403));
    const results = collect();

    queueStatusChange("task", "t1", "completed");
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(secureFetch).toHaveBeenCalledTimes(1);
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(results).toEqual([
      { ok: false, reason: "rejected", httpStatus: 403, kind: "task", id: "t1", status: "completed" },
    ]);
  });

  it("sends a newer value queued while the first request was in flight", async () => {
    let releaseFirst!: (v: unknown) => void;
    secureFetch
      .mockImplementationOnce(() => new Promise((r) => { releaseFirst = r; }))
      .mockResolvedValue(ok());

    queueStatusChange("task", "t1", "in-progress");
    await vi.advanceTimersByTimeAsync(0); // first request now in flight
    queueStatusChange("task", "t1", "completed"); // user moves on before the reply

    releaseFirst(ok());
    await vi.advanceTimersByTimeAsync(0);

    expect(secureFetch).toHaveBeenCalledTimes(2);
    expect(secureFetch.mock.calls[1][1].body).toBe(JSON.stringify({ status: "completed" }));
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
  });

  it("layers unconfirmed changes over fetched data so a refresh can't undo them", () => {
    setOnline(false);
    queueStatusChange("task", "t2", "completed");

    const fetched = [
      { id: "t1", status: "planning" },
      { id: "t2", status: "in-progress" },
    ];
    expect(applyPendingStatuses("task", fetched)).toEqual([
      { id: "t1", status: "planning" },
      { id: "t2", status: "completed" },
    ]);
  });

  it("does nothing on flush when the queue is empty", async () => {
    await flush();
    expect(secureFetch).not.toHaveBeenCalled();
  });
});

describe("syncQueue: conflicts (a newer change elsewhere is never overwritten)", () => {
  it("sends the stage the task started from, and the client-visibility flag when given", async () => {
    queueStatusChange("task", "t1", "completed", { from: "in-progress", shareWithClient: true, label: "Logo" });
    await vi.advanceTimersByTimeAsync(0);
    expect(sentBody(0)).toEqual({ status: "completed", expected_status: "in-progress", shared_with_client: true });
  });

  it("keeps the original starting stage when moves collapse while offline", async () => {
    setOnline(false);
    queueStatusChange("task", "t1", "in-progress", { from: "planning" });
    queueStatusChange("task", "t1", "completed", { from: "in-progress" }); // `from` is only what the screen showed
    setOnline(true);
    await flush();
    expect(sentBody(0)).toEqual({ status: "completed", expected_status: "planning" });
  });

  it("a newer move queued during a request starts from the stage the server just accepted", async () => {
    let releaseFirst!: (v: unknown) => void;
    secureFetch
      .mockImplementationOnce(() => new Promise((r) => { releaseFirst = r; }))
      .mockResolvedValue(ok());

    queueStatusChange("task", "t1", "in-progress", { from: "planning" });
    await vi.advanceTimersByTimeAsync(0);
    queueStatusChange("task", "t1", "completed", { from: "in-progress" });
    releaseFirst(ok());
    await vi.advanceTimersByTimeAsync(0);

    expect(sentBody(1)).toEqual({ status: "completed", expected_status: "in-progress" });
  });

  it("on 409 drops the change, reports a conflict and tells the user on any page", async () => {
    secureFetch.mockResolvedValue(status(409));
    const results = collect();

    queueStatusChange("task", "t1", "completed", { from: "planning", label: "Homepage copy" });
    await vi.advanceTimersByTimeAsync(0);

    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(results[0]).toMatchObject({ ok: false, reason: "conflict", httpStatus: 409 });
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("“Homepage copy” was moved by someone else"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(secureFetch).toHaveBeenCalledTimes(1); // not retried
  });
});

describe("syncQueue: refusals are never silent", () => {
  it("shows a message even when no screen is listening", async () => {
    secureFetch.mockResolvedValue(status(403));
    queueStatusChange("task", "t1", "completed", { label: "Wireframes" });
    await vi.advanceTimersByTimeAsync(0);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("permission to change “Wireframes”"));
  });

  it("says when the task no longer exists", async () => {
    secureFetch.mockResolvedValue(status(404));
    queueStatusChange("task", "t1", "completed", { label: "Old task" });
    await vi.advanceTimersByTimeAsync(0);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("no longer exists"));
  });

  it("does not show anything when a change goes through", async () => {
    queueStatusChange("task", "t1", "completed");
    await vi.advanceTimersByTimeAsync(0);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe("syncQueue: several tabs", () => {
  it("never overwrites a change another tab stored", async () => {
    setOnline(false);
    queueStatusChange("task", "t1", "in-progress");
    // Another tab adds its own change straight to storage.
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...storedQueue(), storedChange("t9")]));

    queueStatusChange("task", "t2", "completed");

    expect(storedQueue().map((i: { meta: { id: string } }) => i.meta.id).sort()).toEqual(["t1", "t2", "t9"]);
  });

  it("picks up another tab's changes through the storage event", () => {
    setOnline(false);
    queueStatusChange("task", "t1", "in-progress"); // starts the queue's listeners
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...storedQueue(), storedChange("t9")]));
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    expect(pendingStatusOf("task", "t9")).toBe("completed");
  });

  it("does not clear a change another tab queued for the same task while a request was out", async () => {
    let releaseFirst!: (v: unknown) => void;
    secureFetch
      .mockImplementationOnce(() => new Promise((r) => { releaseFirst = r; }))
      .mockResolvedValue(ok());

    queueStatusChange("task", "t1", "in-progress");
    await vi.advanceTimersByTimeAsync(0);
    // The other tab replaces it with a newer move.
    localStorage.setItem(STORAGE_KEY, JSON.stringify([storedChange("t1", { version: "other-tab" })]));
    releaseFirst(ok());
    await vi.advanceTimersByTimeAsync(0);

    expect(secureFetch).toHaveBeenCalledTimes(2);
    expect(sentBody(1)).toEqual({ status: "completed" });
  });
});

describe("syncQueue: expired session", () => {
  it("keeps the change on 401, asks to sign in once, and sends it after signing in", async () => {
    secureFetch.mockResolvedValueOnce(status(401)).mockResolvedValue(ok());
    const { result } = renderHook(() => useSyncStatus());

    queueStatusChange("task", "t1", "completed");
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(pendingStatusOf("task", "t1")).toBe("completed");
    expect(result.current.authRequired).toBe(true);
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning.mock.calls[0][0]).toContain("Sign in again");

    // The client signed them out; nothing is sent (and nothing repeated) until they're back.
    localStorage.removeItem("onswift_access");
    await act(() => flush());
    await act(() => flush());
    expect(secureFetch).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledTimes(1);

    signIn();
    await act(() => flush());
    expect(secureFetch).toHaveBeenCalledTimes(2);
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(result.current.authRequired).toBe(false);
  });

  it("never sends a change made under another account", async () => {
    setOnline(false);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([storedChange("mine", { owner: "u1" }), storedChange("theirs", { owner: "u2" })]),
    );
    __reloadSyncQueueFromStorageForTests();
    setOnline(true);

    await flush();

    expect(secureFetch).toHaveBeenCalledTimes(1);
    expect(secureFetch.mock.calls[0][0]).toBe("/api/v2/tasks/mine/");
    expect(pendingStatusOf("task", "theirs")).toBeUndefined();
  });
});

describe("syncQueue: a task the server keeps failing on", () => {
  const failingFor = (badId: string) =>
    secureFetch.mockImplementation(async (url: string) => (url.includes(badId) ? status(500) : ok()));

  it("does not hold up other tasks", async () => {
    failingFor("t1");
    queueStatusChange("task", "t1", "completed");
    queueStatusChange("task", "t2", "completed");
    await vi.advanceTimersByTimeAsync(0);

    expect(pendingStatusOf("task", "t2")).toBeUndefined(); // sent despite t1 failing first
    expect(pendingStatusOf("task", "t1")).toBe("completed");
  });

  it(`stops after ${MAX_SERVER_ATTEMPTS} tries, flags it, and Retry sends it again`, async () => {
    failingFor("t1");
    const results = collect();
    const { result } = renderHook(() => useSyncStatus());

    queueStatusChange("task", "t1", "completed", { label: "Invoice" });
    await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));

    const tries = secureFetch.mock.calls.length;
    expect(tries).toBe(MAX_SERVER_ATTEMPTS);
    expect(result.current.failed).toBe(1);
    expect(pendingStatusOf("task", "t1")).toBe("completed"); // kept, not lost
    expect(results).toEqual([expect.objectContaining({ ok: false, reason: "failed", httpStatus: 500 })]);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("“Invoice” couldn't be saved"),
      expect.objectContaining({ action: expect.objectContaining({ label: "Retry" }) }),
    );

    await act(() => vi.advanceTimersByTimeAsync(60 * 60_000));
    expect(secureFetch).toHaveBeenCalledTimes(tries); // no more automatic tries

    secureFetch.mockResolvedValue(ok());
    await act(async () => {
      retryFailed();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(result.current.failed).toBe(0);
  });
});

describe("syncQueue: old and damaged changes", () => {
  it("drops a change older than 7 days instead of replaying it, and says so", async () => {
    setOnline(false);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        storedChange("t1", {
          queuedAt: Date.now() - MAX_AGE_MS - 1000,
          meta: { kind: "task", id: "t1", status: "completed", label: "Banner" },
        }),
      ]),
    );
    __reloadSyncQueueFromStorageForTests();
    setOnline(true);
    const results = collect();

    await flush();

    expect(secureFetch).not.toHaveBeenCalled();
    expect(pendingStatusOf("task", "t1")).toBeUndefined();
    expect(results[0]).toMatchObject({ ok: false, reason: "expired" });
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("“Banner”: a change made over 7 days ago"));
  });

  it("reports a stored queue it can't read, once", async () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    __reloadSyncQueueFromStorageForTests();

    await flush();
    await flush();

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error.mock.calls[0][0]).toContain("couldn't be read");
  });

  it("keeps working in memory, and warns, when the device can't store changes", () => {
    setOnline(false);
    const realSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === STORAGE_KEY) throw new Error("QuotaExceededError");
      return realSetItem.call(this, key, value);
    });

    queueStatusChange("task", "t1", "completed");

    expect(pendingStatusOf("task", "t1")).toBe("completed");
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("can't store unsaved changes"));
  });
});
