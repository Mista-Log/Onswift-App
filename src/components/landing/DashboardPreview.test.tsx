/**
 * The landing-page dashboard mock is interactive, and tells visitors so: once it scrolls into view a
 * scripted cursor clicks Analytics, then Workspace, then pulsing hotspots mark more things to click.
 * Visitors who prefer reduced motion skip the cursor and get the hotspots straight away.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DashboardPreview } from "./DashboardPreview";

// jsdom has neither observer. The mock counts as on screen as soon as it's observed.
class InstantIntersectionObserver {
  constructor(private cb: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() { this.cb([{ isIntersecting: true }]); }
  disconnect() {}
}
class NoopResizeObserver { observe() {} disconnect() {} }

const prefersReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) => ({ matches: reduce && query.includes("reduce"), media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList
  );

const renderPreview = () => render(<MemoryRouter><DashboardPreview /></MemoryRouter>);
const hotspots = (container: HTMLElement) => container.querySelectorAll('[class*="animate-ping"]');

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", InstantIntersectionObserver);
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("DashboardPreview", () => {
  it("switches views from the sidebar", () => {
    prefersReducedMotion(true);
    renderPreview();
    expect(screen.getByRole("region", { name: /interactive preview/i })).toBeInTheDocument();
    expect(screen.getByText("Active Projects")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Analytics" }));
    expect(screen.getByText("Tasks per week")).toBeInTheDocument();
    expect(screen.queryByText("Active Projects")).not.toBeInTheDocument();
  });

  it("runs the cursor demo (Analytics, then back to Workspace), then shows the hotspots", () => {
    vi.useFakeTimers();
    prefersReducedMotion(false);
    const { container } = renderPreview();
    expect(hotspots(container)).toHaveLength(0);

    // 2s after coming into view the cursor starts; it clicks Analytics about 1.65s later.
    act(() => { vi.advanceTimersByTime(2000 + 1700); });
    expect(screen.getByText("Tasks per week")).toBeInTheDocument();

    // ...then clicks back to Workspace, fades out, and hands over to the hotspots.
    act(() => { vi.advanceTimersByTime(4500); });
    expect(screen.getByText("Active Projects")).toBeInTheDocument();
    expect(hotspots(container)).toHaveLength(3);
  });

  it("skips the cursor for reduced-motion visitors and shows the hotspots right away", () => {
    vi.useFakeTimers();
    prefersReducedMotion(true);
    const { container } = renderPreview();
    expect(hotspots(container)).toHaveLength(3);

    act(() => { vi.advanceTimersByTime(10_000); });
    expect(screen.getByText("Active Projects")).toBeInTheDocument(); // no demo navigated away
  });
});
