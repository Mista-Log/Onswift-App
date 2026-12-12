/**
 * Stage changes made in the task popup (Approve, complete-and-share) go through the offline sync
 * queue like the board does: the popup and board update at once and nothing waits on the network.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TaskDetail } from "@/hooks/useTaskDetail";

const queueStatusChange = vi.fn();
vi.mock("@/lib/syncQueue", () => ({
  queueStatusChange: (...a: unknown[]) => queueStatusChange(...a),
}));
vi.mock("@/api/apiClient", () => ({
  secureFetch: vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const updateTask = vi.fn();
const patchTaskLocal = vi.fn();
let task: TaskDetail;
vi.mock("@/hooks/useTaskDetail", () => ({
  useTaskDetail: () =>
    new Proxy(
      { task, isLoading: false, updateTask, patchTaskLocal },
      // Every other helper the popup takes from the hook is a no-op here.
      { get: (target, key: string) => (key in target ? target[key as keyof typeof target] : vi.fn()) },
    ),
}));

import { TaskDetailModal } from "./TaskDetailModal";

const makeTask = (overrides: Partial<TaskDetail> = {}): TaskDetail => ({
  id: "t1",
  project: "p1",
  name: "Homepage copy",
  description: null,
  assignees: ["u2"],
  assignee_names: ["Ngozi"],
  assignee_avatars: [],
  status: "in-progress",
  awaiting_approval: true,
  revision_requested: false,
  priority: null,
  deadline: null,
  task_time: null,
  recurrence_type: null,
  recurrence_days: null,
  created_at: "2026-12-01T09:00:00Z",
  project_creator_id: "u1",
  project_creator_name: "Creator",
  project_creator_avatar: null,
  comments: [],
  attachments: [],
  checklists: [],
  deliverables: [],
  ...overrides,
});

const open = (props: { hasClients?: boolean; onTaskUpdated?: (t: TaskDetail) => void } = {}) =>
  render(
    <TaskDetailModal
      taskId="t1"
      open
      onOpenChange={() => {}}
      availableAssignees={[]}
      currentUserId="u1"
      isCreator
      {...props}
    />,
  );

beforeEach(() => {
  queueStatusChange.mockReset();
  updateTask.mockReset();
  patchTaskLocal.mockReset();
  task = makeTask();
});

describe("TaskDetailModal stage changes are queued, not sent directly", () => {
  it("Approve completes the task at once through the queue", () => {
    const onTaskUpdated = vi.fn();
    open({ onTaskUpdated });

    fireEvent.click(screen.getByRole("button", { name: /^Approve$/ }));

    expect(queueStatusChange).toHaveBeenCalledWith("task", "t1", "completed", {
      from: "in-progress",
      label: "Homepage copy",
      shareWithClient: undefined,
    });
    expect(updateTask).not.toHaveBeenCalled();
    expect(patchTaskLocal).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed", awaiting_approval: false }),
    );
    expect(onTaskUpdated).toHaveBeenCalledWith(expect.objectContaining({ id: "t1", status: "completed" }));
  });

  it("with clients, 'Complete & show client' queues the completion with the share flag", () => {
    open({ hasClients: true });

    fireEvent.click(screen.getByRole("button", { name: /^Approve$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Complete & show client" }));

    expect(queueStatusChange).toHaveBeenCalledWith("task", "t1", "completed", {
      from: "in-progress",
      label: "Homepage copy",
      shareWithClient: true,
    });
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("with clients, 'Complete only' queues a plain completion", () => {
    open({ hasClients: true });

    fireEvent.click(screen.getByRole("button", { name: /^Approve$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Complete only" }));

    expect(queueStatusChange).toHaveBeenCalledWith("task", "t1", "completed", {
      from: "in-progress",
      label: "Homepage copy",
      shareWithClient: undefined,
    });
    expect(updateTask).not.toHaveBeenCalled();
  });
});
