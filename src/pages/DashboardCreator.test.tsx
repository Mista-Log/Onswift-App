import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/tasks/QuickToDo", () => ({ QuickToDo: () => <section>my tasks panel</section> }));
vi.mock("@/contexts/ProjectContext", () => ({
  useProjects: () => ({ projects: [], isLoading: false, deleteProject: vi.fn() }),
}));

import DashboardCreator from "./DashboardCreator";

const renderDashboard = () =>
  render(
    <MemoryRouter>
      <DashboardCreator />
    </MemoryRouter>,
  );

describe("DashboardCreator slides", () => {
  it("puts Active Projects and Quick To-Dos side by side in one swipeable track on phones, stacked from md up", () => {
    renderDashboard();
    const projects = screen.getByRole("heading", { name: "Active Projects" }).closest("section")!;
    const track = projects.parentElement!;
    expect(track).toHaveClass("flex", "snap-x", "snap-mandatory", "overflow-x-auto", "md:block");
    expect(track).toContainElement(screen.getByText("my tasks panel"));
    expect(projects).toHaveClass("w-full", "shrink-0", "snap-center");
  });

  it("shows a dot per slide, phones only, with the first one active", () => {
    renderDashboard();
    const first = screen.getByRole("button", { name: "Show Active Projects" });
    const second = screen.getByRole("button", { name: "Show Quick To-Dos" });
    expect(first.parentElement).toHaveClass("md:hidden");
    expect(first).toHaveAttribute("aria-current", "true");
    expect(second).not.toHaveAttribute("aria-current");
  });

  it("switches the active dot when one is tapped", () => {
    renderDashboard();
    fireEvent.click(screen.getByRole("button", { name: "Show Quick To-Dos" }));
    expect(screen.getByRole("button", { name: "Show Quick To-Dos" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Show Active Projects" })).not.toHaveAttribute("aria-current");
  });
});
