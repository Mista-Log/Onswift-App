import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { SyncSnapshot } from "@/lib/syncQueue";

let state: SyncSnapshot;
const retryFailed = vi.fn();
vi.mock("@/lib/syncQueue", () => ({
  useSyncStatus: () => state,
  retryFailed: () => retryFailed(),
}));

import { SyncStatusPill } from "./SyncStatusPill";

const base: SyncSnapshot = { pending: 0, syncing: false, online: true, failed: 0, authRequired: false };

beforeEach(() => {
  retryFailed.mockReset();
  state = { ...base };
});

describe("SyncStatusPill", () => {
  it("shows nothing when everything is saved", () => {
    const { container } = render(<SyncStatusPill />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows changes kept on the device while offline", () => {
    state = { ...base, online: false, pending: 2 };
    render(<SyncStatusPill />);
    expect(screen.getByRole("status")).toHaveAttribute("title", "Offline · 2 changes saved on this device");
  });

  it("shows Saving… while changes are on their way", () => {
    state = { ...base, pending: 1, syncing: true };
    render(<SyncStatusPill />);
    expect(screen.getByRole("status")).toHaveAttribute("title", "Saving…");
  });

  it("asks to sign in when the session expired with changes waiting", () => {
    state = { ...base, pending: 3, authRequired: true };
    render(<SyncStatusPill />);
    const pill = screen.getByRole("status");
    expect(pill).toHaveAttribute("title", "Sign in to save 3 changes");
    expect(pill).toHaveAttribute("href", "/login");
  });

  it("flags changes that couldn't be saved and retries them on click", () => {
    state = { ...base, pending: 1, failed: 1 };
    render(<SyncStatusPill />);
    expect(screen.getByRole("status")).toHaveAttribute("title", "1 change not saved");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retryFailed).toHaveBeenCalledTimes(1);
  });
});
