import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockMembers: { id: string; name: string; avatar?: string }[] = [];
vi.mock("@/contexts/TeamContext", () => ({ useTeam: () => ({ teamMembers: mockMembers }) }));
vi.mock("@/components/dashboard/InviteMemberModal", () => ({
  InviteMemberModal: ({ open }: { open: boolean }) => (open ? <div>invite dialog</div> : null),
}));

import { TeamQuickAccess } from "./TeamQuickAccess";

const member = (id: number) => ({ id: String(id), name: `Person ${id} Surname` });

const renderBar = () =>
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/dashboard" element={<TeamQuickAccess />} />
        <Route path="/team" element={<div>team page</div>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  mockMembers = [];
});

describe("TeamQuickAccess", () => {
  it("shows only the invite button when there is no team yet", () => {
    renderBar();
    expect(screen.getByRole("button", { name: "Add member" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Team:/ })).not.toBeInTheDocument();
  });

  it("overlaps up to three avatars and counts the rest", () => {
    mockMembers = [1, 2, 3, 4, 5].map(member);
    renderBar();
    const stack = screen.getByRole("button", { name: "Team: 5 members" });
    expect(stack).toHaveClass("-space-x-2");
    expect(stack).toHaveTextContent("+2");
    expect(stack).toHaveTextContent("P1"); // initials while the photo loads
  });

  it("opens the Team page from the avatars", () => {
    mockMembers = [member(1)];
    renderBar();
    fireEvent.click(screen.getByRole("button", { name: "Team: 1 member" }));
    expect(screen.getByText("team page")).toBeInTheDocument();
  });

  it("sits in one capsule that phones don't show", () => {
    const { container } = renderBar();
    expect(container.firstElementChild).toHaveClass("hidden", "md:flex", "rounded-full");
  });

  it("opens the invite dialog from the plus", () => {
    renderBar();
    expect(screen.queryByText("invite dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add member" }));
    expect(screen.getByText("invite dialog")).toBeInTheDocument();
  });
});
