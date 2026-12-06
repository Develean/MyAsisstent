import { describe, it, expect } from 'bun:test';
import focusReducer, {
  setDuration,
  setCustomDuration,
  applySuggestedDuration,
  togglePlayPause,
  tick,
} from '../focusSlice';

describe('focusSlice - applySuggestedDuration', () => {
  it('preserves user-configured duration when clicking Home Review / Focus shortcut', () => {
    let state = focusReducer(undefined, { type: '@@INIT' });
    state = focusReducer(state, setDuration(45));
    expect(state.durationMinutes).toBe(45);
    expect(state.remainingSeconds).toBe(45 * 60);

    // Clicking "Review Materi Ujian" (suggests 25m) must NOT overwrite 45m!
    state = focusReducer(state, applySuggestedDuration(25));
    expect(state.durationMinutes).toBe(45);
    expect(state.remainingSeconds).toBe(45 * 60);
  });

  it('preserves custom duration and running timer without resetting to 25m', () => {
    let state = focusReducer(undefined, { type: '@@INIT' });
    state = focusReducer(state, setCustomDuration(15));
    state = focusReducer(state, togglePlayPause());
    expect(state.isRunning).toBe(true);
    const savedTargetEnd = state.targetEndTime;

    state = focusReducer(state, applySuggestedDuration(25));
    expect(state.isRunning).toBe(true);
    expect(state.durationMinutes).toBe(15);
    expect(state.targetEndTime).toBe(savedTargetEnd);
  });

  it('preserves paused mid-session progress even on default 25m duration', () => {
    let state = focusReducer(undefined, { type: '@@INIT' });
    state = focusReducer(state, togglePlayPause());
    // Simulate mid-session remaining seconds then pause
    state = { ...state, targetEndTime: null, remainingSeconds: 18 * 60 + 12 };
    state = focusReducer(state, tick());
    state = focusReducer(state, togglePlayPause());
    expect(state.isRunning).toBe(false);
    const pausedSec = state.remainingSeconds;
    expect(pausedSec).toBeLessThan(25 * 60);

    state = focusReducer(state, applySuggestedDuration(25));
    expect(state.remainingSeconds).toBe(pausedSec);
    expect(state.isRunning).toBe(false);
  });

  it('applies suggested duration only when timer is pristine and unconfigured', () => {
    let state = focusReducer(undefined, { type: '@@INIT' });
    state = focusReducer(state, applySuggestedDuration(30));
    expect(state.durationMinutes).toBe(30);
    expect(state.remainingSeconds).toBe(30 * 60);
  });
});

