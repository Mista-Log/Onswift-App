import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";

const secureFetch = vi.fn();
vi.mock("@/api/apiClient", () => ({ secureFetch: (...a: unknown[]) => secureFetch(...a) }));

let pending: Record<string, string> = {};
vi.mock("@/lib/syncQueue", () => ({
  pendingStatusOf: (_kind: string, id: string) => pending[id],
}));

import { useTaskDetail } from "./useTaskDetail";

const serverTask = { id: "t1", name: "Design", status: "planning", awaiting_approval: false };

beforeEach(() => {
  pending = {};
  secureFetch.mockReset();
  secureFetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ...serverTask }) });
});

describe("useTaskDetail and changes saved on this device", () => {
  it("shows a stage the user set offline over the one the server still has", async () => {
    pending = { t1: "completed" };
    const { result } = renderHook(() => useTaskDetail());
    await act(() => result.current.fetchTask("t1"));
    expect(result.current.task?.status).toBe("completed");
  });

  it("shows the server's stage when nothing is waiting", async () => {
    const { result } = renderHook(() => useTaskDetail());
    await act(() => result.current.fetchTask("t1"));
    expect(result.current.task?.status).toBe("planning");
  });

  it("refreshing keeps the unsent stage too", async () => {
    const { result } = renderHook(() => useTaskDetail());
    await act(() => result.current.fetchTask("t1"));
    pending = { t1: "in-progress" };
    await act(() => result.current.refreshTask("t1"));
    expect(result.current.task?.status).toBe("in-progress");
  });

  it("patchTaskLocal changes the open task without calling the server", async () => {
    const { result } = renderHook(() => useTaskDetail());
    await act(() => result.current.fetchTask("t1"));
    secureFetch.mockClear();
    act(() => result.current.patchTaskLocal({ status: "completed" }));
    expect(result.current.task?.status).toBe("completed");
    expect(secureFetch).not.toHaveBeenCalled();
  });
});
