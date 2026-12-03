import { describe, expect, it } from 'vitest';
import { computeFitScale } from '@/lib/fitScale';

describe('computeFitScale', () => {
  it('leaves content that already fits untouched', () => {
    expect(computeFitScale(400, 300)).toBe(1);
    expect(computeFitScale(400, 400)).toBe(1);
  });

  it('shrinks overflowing content, rounding down', () => {
    expect(computeFitScale(400, 500)).toBe(0.8);
    expect(computeFitScale(200, 300)).toBe(0.666);
  });

  it('stays at 1 while nothing is measurable', () => {
    expect(computeFitScale(0, 0)).toBe(1);
    expect(computeFitScale(0, 300)).toBe(1);
  });
});
