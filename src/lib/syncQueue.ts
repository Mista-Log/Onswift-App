import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { secureFetch } from "@/api/apiClient";

// Write-behind queue for task status changes: the screen updates instantly, the change is stored on
// this device, and it is sent to the server in the background, retrying until the server accepts it
// (weak network, offline, or a reload in between). Only status changes go through here (plus the
// "show to client" flag that goes with completing a task).
//
// Guarantees:
// - Integrity: each change carries the stage the task was in when the user moved it
//   (`expected_status`); if someone moved it since, the server refuses (409) instead of letting an
//   old offline change overwrite a newer one.
// - Several tabs: localStorage is the source of truth. Every change re-reads it before writing, and
//   tabs hear each other through the `storage` event, so one tab never wipes another's changes.
// - Nothing fails silently: refusals, conflicts, expired and stuck changes are announced with a
//   toast from here, whatever page is open. A session that expired keeps its changes and asks the
//   user to sign in again. A change the server keeps failing on stops retrying and is flagged
//   (Retry in the top bar) without holding up other tasks. Changes older than 7 days are dropped.

export type StatusKind = "task" | "personal";
export type TaskStatus = "planning" | "in-progress" | "completed";

interface QueuedChange {
  key: string;
  method: "PATCH";
  url: string;
  body: { status: TaskStatus; expected_status?: TaskStatus; shared_with_client?: boolean };
  meta: { kind: StatusKind; id: string; status: TaskStatus; label?: string };
  /** The account that made the change; never sent while someone else is signed in. */
  owner?: string;
  /** Identifies this exact change, so a reply can't clear a newer one for the same task. */
  version: string;
  /** Server-error attempts so far (network drops don't count). */
  attempts: number;
  queuedAt: number;
  nextAttemptAt?: number;
  /** The server kept failing; waiting for the user to press Retry. */
  failed?: boolean;
}

export type SyncFailure = "rejected" | "conflict" | "expired" | "failed";

export interface SyncResult {
  ok: boolean;
  kind: StatusKind;
  id: string;
  status: TaskStatus;
  label?: string;
  /** Why it didn't go through (only when ok is false). */
  reason?: SyncFailure;
  /** HTTP status when the server answered with an error. */
  httpStatus?: number;
}

export interface SyncSnapshot {
  /** Changes still to be sent (includes failed ones). */
  pending: number;
  syncing: boolean;
  online: boolean;
  /** Changes the server kept failing on; they wait for Retry. */
  failed: number;
  /** The session expired; changes are kept until the user signs in again. */
  authRequired: boolean;
}

export interface QueueOptions {
  /** The stage the task was in before this move, as the screen showed it. */
  from?: TaskStatus;
  /** Also set "visible to client" (only meaningful when completing). */
  shareWithClient?: boolean;
  /** Task name, for messages. */
  label?: string;
}

// Shares the cache prefix so logging out (clearAllCache) also drops unsent changes; they must
// never be replayed under a different account.
const STORAGE_KEY = "onswift_cache_sync_queue";
const FLUSH_INTERVAL_MS = 15_000;
const MAX_BACKOFF_MS = 30_000;
/** Server errors in a row before a change stops retrying and is flagged. */
export const MAX_SERVER_ATTEMPTS = 8;
/** Older changes are dropped: replaying a week-old move would surprise everyone. */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const URLS: Record<StatusKind, (id: string) => string> = {
  task: (id) => `/api/v2/tasks/${id}/`,
  personal: (id) => `/api/v2/personal-tasks/${id}/`,
};

const backoff = (attempts: number) => Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.max(0, attempts - 1));
const newVersion = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const sameChange = (a: QueuedChange, b: QueuedChange) => a.key === b.key && a.version === b.version;

function normalize(raw: unknown): QueuedChange | null {
  const i = raw as Partial<QueuedChange> | null;
  if (!i || !i.key || !i.url || !i.body?.status || !i.meta) return null;
  return {
    ...(i as QueuedChange),
    version: String(i.version ?? newVersion()),
    attempts: typeof i.attempts === "number" ? i.attempts : 0,
    queuedAt: typeof i.queuedAt === "number" ? i.queuedAt : Date.now(),
  };
}

let corruptedOnLoad = false;

/** Read the stored queue. `null` means storage couldn't be read (keep what's in memory). */
function readStored(): QueuedChange[] | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("not a list");
    return parsed.map(normalize).filter((i): i is QueuedChange => i !== null);
  } catch {
    // Unreadable (corrupted) queue: say so (in prune) instead of losing it quietly, and start clean.
    corruptedOnLoad = true;
    return [];
  }
}

let items: QueuedChange[] = readStored() ?? [];
/** Set when writing to storage failed: the queue then lives in this tab's memory only. */
let storageBroken = false;
let flushing = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let networkFailures = 0;
let authRequired = false;
let authToastShown = false;

const listeners = new Set<() => void>();
const resultListeners = new Set<(r: SyncResult) => void>();

const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

function hasSession(): boolean {
  try {
    return !!localStorage.getItem("onswift_access");
  } catch {
    return true;
  }
}

function currentUserId(): string | undefined {
  try {
    const raw = localStorage.getItem("onswift_user");
    const id = raw ? JSON.parse(raw)?.id : undefined;
    return id === undefined || id === null ? undefined : String(id);
  } catch {
    return undefined;
  }
}

function makeSnapshot(): SyncSnapshot {
  return {
    pending: items.length,
    syncing: flushing,
    online: isOnline(),
    failed: items.filter((i) => i.failed).length,
    authRequired,
  };
}

let snapshot: SyncSnapshot = makeSnapshot();

function refreshSnapshot() {
  const next = makeSnapshot();
  if ((Object.keys(next) as (keyof SyncSnapshot)[]).some((k) => next[k] !== snapshot[k])) {
    snapshot = next;
    listeners.forEach((l) => l());
  }
}

function persist() {
  if (storageBroken) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    storageBroken = true;
    toast.warning("This device can't store unsaved changes. Keep this tab open until they're saved.");
  }
}

/** Pick up what other tabs wrote. */
function reload() {
  if (storageBroken) return;
  const stored = readStored();
  if (stored) items = stored;
}

/** Read-modify-write against the stored queue, so changes made in other tabs are never lost. */
function update(change: (list: QueuedChange[]) => QueuedChange[]) {
  reload();
  items = change(items);
  persist();
  refreshSnapshot();
}

const quoted = (label?: string) => (label ? `“${label}”` : "A task");

function announce(r: SyncResult) {
  if (r.ok) return;
  const name = quoted(r.label);
  if (r.reason === "conflict") {
    toast.warning(`${name} was moved by someone else, so your change wasn't applied.`);
  } else if (r.reason === "expired") {
    toast.warning(`${name}: a change made over 7 days ago was never saved, so it was discarded.`);
  } else if (r.reason === "failed") {
    toast.error(`${name} couldn't be saved; the server keeps failing.`, {
      action: { label: "Retry", onClick: () => retryFailed() },
    });
  } else if (r.httpStatus === 403) {
    toast.error(`You don't have permission to change ${r.label ? name : "that task"}, so it was undone.`);
  } else if (r.httpStatus === 404) {
    toast.error(`${name} no longer exists, so your change was dropped.`);
  } else {
    toast.error(`${name} couldn't be saved, so the change was undone.`);
  }
}

function emit(result: SyncResult) {
  announce(result);
  resultListeners.forEach((l) => l(result));
}

const failureOf = (item: QueuedChange, extra: Partial<SyncResult>): SyncResult => ({
  ok: false,
  ...item.meta,
  ...extra,
});

function needSignIn() {
  if (!authRequired) {
    authRequired = true;
    refreshSnapshot();
  }
  if (!authToastShown) {
    authToastShown = true;
    const n = items.length;
    toast.warning(
      `Your session expired. Sign in again to save ${n === 1 ? "your change" : `your ${n} changes`}; they're kept on this device.`,
      {
        duration: 10_000,
        action: { label: "Sign in", onClick: () => window.location.assign("/login") },
      },
    );
  }
}

function signedInAgain() {
  authToastShown = false;
  if (authRequired) {
    authRequired = false;
    refreshSnapshot();
  }
}

function scheduleAt(delay: number) {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flush();
  }, Math.max(0, delay));
}

/** Wake up when the earliest change waiting on a server error is due again. */
function scheduleNextDue() {
  const due = items.filter((i) => !i.failed && i.nextAttemptAt).map((i) => i.nextAttemptAt!);
  if (due.length) scheduleAt(Math.min(...due) - Date.now());
}

/** Drop changes that are too old, or that belong to an account that isn't signed in now. */
function prune() {
  if (corruptedOnLoad) {
    reload();
    persist(); // write the clean queue back so this is only reported once
    corruptedOnLoad = false;
    toast.error("Some task changes saved on this device couldn't be read and were lost.");
  }
  reload();
  const now = Date.now();
  const user = currentUserId();
  const isExpired = (i: QueuedChange) => now - i.queuedAt > MAX_AGE_MS;
  // Made under another account on this device: never replay it as the current user.
  const isOtherAccount = (i: QueuedChange) => !!(user && i.owner && i.owner !== user);
  const expired = items.filter(isExpired);
  if (!expired.length && !items.some(isOtherAccount)) return;
  update((list) => list.filter((i) => !isExpired(i) && !isOtherAccount(i)));
  expired.forEach((i) => emit(failureOf(i, { reason: "expired" })));
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("online", () => {
    refreshSnapshot();
    void flush();
  });
  window.addEventListener("offline", refreshSnapshot);
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      reload();
      refreshSnapshot();
    } else if (e.key === "onswift_access" && e.newValue) {
      void flush(); // signed in again in another tab
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush();
  });
  setInterval(() => void flush(), FLUSH_INTERVAL_MS);
  void flush();
}

/** Send everything that is waiting. Safe to call at any time; concurrent calls are ignored. */
export async function flush(): Promise<void> {
  if (flushing) return;
  prune();
  if (items.length === 0) return;
  if (!isOnline()) {
    refreshSnapshot();
    return;
  }
  if (!hasSession()) {
    needSignIn();
    return;
  }
  signedInAgain();

  flushing = true;
  refreshSnapshot();
  let stopped = false; // waiting on the connection or a sign-in, not on a single change
  try {
    // Bounded so misbehaving storage can never spin forever; the interval picks up the rest.
    for (let guard = 0; guard < 200; guard++) {
      reload();
      const now = Date.now();
      const item = items.find((i) => !i.failed && (i.nextAttemptAt ?? 0) <= now);
      if (!item) break;

      let res: Response;
      try {
        res = await secureFetch(item.url, { method: item.method, body: JSON.stringify(item.body) });
      } catch {
        // No answer at all: the connection is down. Everything waits; this doesn't count
        // against the change itself.
        networkFailures += 1;
        stopped = true;
        scheduleAt(backoff(networkFailures));
        return;
      }
      networkFailures = 0;

      if (res.ok) {
        update((list) =>
          list
            .filter((i) => !sameChange(i, item))
            // A newer move of the same task queued while this was in flight now starts from
            // the stage the server just accepted.
            .map((i) =>
              i.key === item.key && i.body.expected_status
                ? { ...i, body: { ...i.body, expected_status: item.body.status } }
                : i,
            ),
        );
        emit({ ok: true, ...item.meta });
      } else if (res.status === 401) {
        // Sign-in expired and couldn't be renewed: keep the change for when they're back.
        stopped = true;
        needSignIn();
        return;
      } else if (res.status >= 500 || res.status === 408 || res.status === 429) {
        // The server is struggling with this one: back off on it alone, other tasks carry on.
        const attempts = item.attempts + 1;
        const failed = attempts >= MAX_SERVER_ATTEMPTS;
        update((list) =>
          list.map((i) =>
            sameChange(i, item) ? { ...i, attempts, nextAttemptAt: now + backoff(attempts), failed } : i,
          ),
        );
        if (failed) emit(failureOf(item, { reason: "failed", httpStatus: res.status }));
      } else {
        // The server refused it (moved meanwhile, not allowed, gone, invalid): retrying can't help.
        update((list) => list.filter((i) => !sameChange(i, item)));
        emit(failureOf(item, { reason: res.status === 409 ? "conflict" : "rejected", httpStatus: res.status }));
      }
    }
  } finally {
    flushing = false;
    refreshSnapshot();
    if (!stopped) scheduleNextDue();
  }
}

/**
 * Record a status change to be sent in the background. Several quick changes to the same task
 * collapse into one request carrying the latest status (and the stage it started from).
 */
export function queueStatusChange(
  kind: StatusKind,
  id: string,
  status: TaskStatus,
  options: QueueOptions = {},
): void {
  start();
  const key = `${kind}-status:${id}`;
  update((list) => {
    const existing = list.find((i) => i.key === key);
    // While an earlier move is still unsent, the server is still where that one started.
    const expected = existing ? existing.body.expected_status : options.from;
    const change: QueuedChange = {
      key,
      method: "PATCH",
      url: URLS[kind](id),
      body: {
        status,
        ...(expected ? { expected_status: expected } : {}),
        ...(options.shareWithClient !== undefined ? { shared_with_client: options.shareWithClient } : {}),
      },
      meta: { kind, id, status, ...(options.label ? { label: options.label } : {}) },
      owner: currentUserId(),
      version: newVersion(),
      attempts: 0,
      queuedAt: Date.now(),
    };
    return existing ? list.map((i) => (i.key === key ? change : i)) : [...list, change];
  });
  void flush();
}

/** Send the changes the server kept failing on again (the Retry button). */
export function retryFailed(): void {
  update((list) =>
    list.map((i) => (i.failed ? { ...i, failed: false, attempts: 0, nextAttemptAt: undefined } : i)),
  );
  void flush();
}

/** The status the user set that the server has not confirmed yet, if any. */
export function pendingStatusOf(kind: StatusKind, id: string): TaskStatus | undefined {
  return items.find((i) => i.meta.kind === kind && i.meta.id === id)?.meta.status;
}

/** Layer unconfirmed status changes over freshly fetched data so a refresh can't undo them. */
export function applyPendingStatuses<T extends { id: string; status: string }>(kind: StatusKind, list: T[]): T[] {
  if (items.length === 0) return list;
  return list.map((entry) => {
    const pending = pendingStatusOf(kind, entry.id);
    return pending && pending !== entry.status ? { ...entry, status: pending } : entry;
  });
}

/** Be told when a queued change was accepted (ok) or not. Messages are already shown from here. */
export function onSyncResult(listener: (r: SyncResult) => void): () => void {
  resultListeners.add(listener);
  return () => {
    resultListeners.delete(listener);
  };
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snapshot;

/** Live queue state for a status indicator. */
export function useSyncStatus(): SyncSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Test helper: forget everything in memory and storage. */
export function __resetSyncQueueForTests() {
  items = [];
  flushing = false;
  storageBroken = false;
  corruptedOnLoad = false;
  networkFailures = 0;
  authRequired = false;
  authToastShown = false;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  resultListeners.clear();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  snapshot = makeSnapshot();
}

/** Test helper: reload the queue from storage, like a page refresh would. */
export function __reloadSyncQueueFromStorageForTests() {
  storageBroken = false;
  items = readStored() ?? [];
  snapshot = makeSnapshot();
}
