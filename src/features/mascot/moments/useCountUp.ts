import { useEffect, useState } from 'react';

/**
 * Smooth ease-out integer count-up driven by lightweight interval (no JS rAF SVG loops).
 * Immediately displays the final target value when reducedMotion is enabled (Bab 4.6).
 */
export function useCountUp(params: {
  from: number;
  to: number;
  durationMs: number;
  delayMs?: number;
  active: boolean;
  reducedMotion?: boolean;
}): number {
  const { from, to, durationMs, delayMs = 0, active, reducedMotion = false } = params;
  const [value, setValue] = useState(reducedMotion ? to : from);

  useEffect(() => {
    if (!active) {
      setValue(reducedMotion ? to : from);
      return;
    }
    if (reducedMotion || durationMs <= 0 || from === to) {
      setValue(to);
      return;
    }

    setValue(from);
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const delayTimer = setTimeout(() => {
      const startTime = Date.now();
      intervalId = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Cubic ease-out
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = Math.round(from + (to - from) * eased);
        setValue(nextVal);
        if (progress >= 1 && intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      }, 32);
    }, delayMs);

    return () => {
      clearTimeout(delayTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [from, to, durationMs, delayMs, active, reducedMotion]);

  return value;
}

