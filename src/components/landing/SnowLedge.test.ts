import { describe, expect, it } from 'vitest';
import { BALL_MAX_R, EDGE_H, MAX_H, MAX_SLOPE, ballRadius, launchVelocity, settle } from './SnowLedge';

const total = (h: Float32Array) => h.reduce((sum, v) => sum + v, 0) * 4; // columns are 4px wide

describe('settle', () => {
  it('never creates or loses snow: what leaves the pile is what spilled off the ends', () => {
    const h = Float32Array.from({ length: 60 }, (_, i) => (i % 7) * 6);
    const before = total(h);
    const { left, right } = settle(h);
    expect(total(h) + left + right).toBeCloseTo(before, 3);
  });

  it('caps the depth, keeps the ends low, and smooths cliffs over time', () => {
    const h = new Float32Array(40).fill(10);
    h[20] = 80;
    for (let i = 0; i < 400; i++) settle(h);
    expect(Math.max(...h)).toBeLessThanOrEqual(MAX_H + 1e-6);
    expect(h[0]).toBeLessThanOrEqual(EDGE_H + 1e-6);
    expect(h[39]).toBeLessThanOrEqual(EDGE_H + 1e-6);
    for (let i = 0; i < 39; i++) expect(Math.abs(h[i] - h[i + 1])).toBeLessThanOrEqual(MAX_SLOPE + 0.5);
  });

  it('spills from a full pile, so snow keeps falling off the ends', () => {
    const h = new Float32Array(30).fill(MAX_H);
    const { left, right } = settle(h);
    expect(left).toBeGreaterThan(0);
    expect(right).toBeGreaterThan(0);
  });
});

describe('launchVelocity', () => {
  it('lands a hopping ball on its target after the given time', () => {
    const g = 1400;
    const t = 0.55;
    const { vx, vy } = launchVelocity(120, -40, t, g);
    expect(vx * t).toBeCloseTo(120);
    expect(vy * t + 0.5 * g * t * t).toBeCloseTo(-40);
  });
});

describe('ballRadius', () => {
  it('grows with the snow in the ball, up to the cap', () => {
    expect(ballRadius(Math.PI * 49)).toBeCloseTo(7);
    expect(ballRadius(1e6)).toBe(BALL_MAX_R);
    expect(ballRadius(-5)).toBe(0);
  });
});
