/**
 * The AI Ops demo animates three scenes in sync with the steps beside it. With reduced motion there
 * is no clock: every scene sits in its finished state, and the steps switch scenes on click.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AiOpsDemo } from './AiOpsDemo';

class InstantIntersectionObserver {
  constructor(private cb: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() { this.cb([{ isIntersecting: true }]); }
  disconnect() {}
}

const prefersReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => ({ matches: reduce && query.includes('reduce'), media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList
  );

const step = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', InstantIntersectionObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AiOpsDemo', () => {
  it('starts on the planning step', () => {
    prefersReducedMotion(true);
    render(<AiOpsDemo />);
    expect(step(/Breaks projects into tasks/)).toHaveAttribute('aria-current', 'step');
    expect(step(/Assigns by skill and capacity/)).not.toHaveAttribute('aria-current');
  });

  it('shows each scene finished when motion is reduced, and switches scenes from the steps', () => {
    prefersReducedMotion(true);
    render(<AiOpsDemo />);
    expect(screen.getByText('Plan Vivian’s website project for next week')).toBeInTheDocument();
    expect(screen.getByText('Plan ready')).toBeInTheDocument();

    fireEvent.click(step(/Assigns by skill and capacity/));
    expect(step(/Assigns by skill and capacity/)).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('4 tasks assigned')).toBeInTheDocument();

    fireEvent.click(step(/Follows up automatically/));
    expect(step(/Follows up automatically/)).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('All caught up')).toBeInTheDocument();
  });

  it('with motion, the prompt starts empty and the agent is listening', () => {
    prefersReducedMotion(false);
    vi.stubGlobal('requestAnimationFrame', () => 0); // hold the clock at zero
    vi.stubGlobal('cancelAnimationFrame', () => {});
    render(<AiOpsDemo />);
    expect(screen.getByText('Describe a project…')).toBeInTheDocument();
    expect(screen.getByText('Listening…')).toBeInTheDocument();
  });
});
