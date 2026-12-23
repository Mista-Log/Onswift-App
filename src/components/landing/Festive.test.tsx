import { describe, expect, it } from 'vitest';
import { isFestiveSeason } from './Festive';

describe('isFestiveSeason', () => {
  it('is on from 1 December through 6 January', () => {
    expect(isFestiveSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isFestiveSeason(new Date(2026, 11, 25))).toBe(true);
    expect(isFestiveSeason(new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(isFestiveSeason(new Date(2027, 0, 1))).toBe(true);
    expect(isFestiveSeason(new Date(2027, 0, 6, 23, 59))).toBe(true);
  });

  it('is off for the rest of the year', () => {
    expect(isFestiveSeason(new Date(2027, 0, 7))).toBe(false);
    expect(isFestiveSeason(new Date(2027, 5, 15))).toBe(false);
    expect(isFestiveSeason(new Date(2026, 10, 30, 23, 59))).toBe(false);
  });
});
