import { describe, expect, it } from 'vitest';
import { toFiveStarScale } from '../src/toolbar/preview';

describe('toFiveStarScale', () => {
  it('keeps plain numbers on the default 1–5 scale', () => {
    expect(toFiveStarScale({ ratingValue: 4.5 })).toBe(4.5);
    expect(toFiveStarScale({ ratingValue: '4.2' })).toBe(4.2);
    expect(toFiveStarScale({ ratingValue: 4, bestRating: 5 })).toBe(4);
  });

  it('maps other numeric scales via bestRating and worstRating', () => {
    expect(toFiveStarScale({ ratingValue: 88, bestRating: 100, worstRating: 0 })).toBeCloseTo(4.52);
    expect(toFiveStarScale({ ratingValue: 10, bestRating: 10 })).toBe(5);
    expect(toFiveStarScale({ ratingValue: 1, bestRating: 10 })).toBe(1);
  });

  it('reads percentages and fractions', () => {
    expect(toFiveStarScale({ ratingValue: '60%' })).toBe(3);
    expect(toFiveStarScale({ ratingValue: '6 / 10' })).toBe(3);
    expect(toFiveStarScale({ ratingValue: '8/10' })).toBe(4);
  });

  it('returns 0 without a rating', () => {
    expect(toFiveStarScale(undefined)).toBe(0);
    expect(toFiveStarScale({})).toBe(0);
  });
});
