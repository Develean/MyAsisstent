import { describe, expect, it } from 'bun:test';
import { calculateFocusExp } from '../focusExp';

describe('calculateFocusExp', () => {
  it('scales EXP upward with longer focus durations and progressive bonuses', () => {
    expect(calculateFocusExp(10)).toEqual({
      durationMinutes: 10,
      baseExp: 8,
      bonusExp: 0,
      totalExp: 8,
      tierLabel: null,
    });
    expect(calculateFocusExp(25)).toEqual({
      durationMinutes: 25,
      baseExp: 20,
      bonusExp: 0,
      totalExp: 20,
      tierLabel: null,
    });
    expect(calculateFocusExp(30)).toEqual({
      durationMinutes: 30,
      baseExp: 24,
      bonusExp: 4,
      totalExp: 28,
      tierLabel: 'Fokus stabil',
    });
    expect(calculateFocusExp(50)).toEqual({
      durationMinutes: 50,
      baseExp: 40,
      bonusExp: 10,
      totalExp: 50,
      tierLabel: 'Fokus dalam',
    });
    expect(calculateFocusExp(60)).toEqual({
      durationMinutes: 60,
      baseExp: 48,
      bonusExp: 18,
      totalExp: 66,
      tierLabel: 'Sesi panjang',
    });
    expect(calculateFocusExp(90)).toEqual({
      durationMinutes: 90,
      baseExp: 72,
      bonusExp: 28,
      totalExp: 100,
      tierLabel: 'Maraton fokus',
    });
  });

  it('is monotonically non-decreasing across 1..180 minutes and strictly higher every 5 minutes', () => {
    let prev = calculateFocusExp(1).totalExp;
    for (let m = 2; m <= 180; m += 1) {
      const curr = calculateFocusExp(m).totalExp;
      expect(curr).toBeGreaterThanOrEqual(prev);
      prev = curr;
    }

    for (let m = 5; m <= 175; m += 5) {
      expect(calculateFocusExp(m + 5).totalExp).toBeGreaterThan(
        calculateFocusExp(m).totalExp
      );
    }
  });

  it('clamps extreme or invalid inputs safely', () => {
    expect(calculateFocusExp(0).durationMinutes).toBe(1);
    expect(calculateFocusExp(0).totalExp).toBe(2);
    expect(calculateFocusExp(999).durationMinutes).toBe(180);
    expect(calculateFocusExp(999).totalExp).toBe(172);
    expect(calculateFocusExp(Number.NaN).durationMinutes).toBe(25);
    expect(calculateFocusExp(Number.NaN).totalExp).toBe(20);
  });
});

