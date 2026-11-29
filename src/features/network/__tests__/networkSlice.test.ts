import { describe, it, expect, beforeEach } from 'bun:test';
import networkReducer, {
  setDeviceOnline,
  setManualOfflineMode,
  computeEffectiveOffline,
  computeOfflineReason,
  selectIsEffectiveOffline,
  selectOfflineReason,
} from '../networkSlice';

describe('networkSlice - Offline Mode & Automatic Internet Fallback', () => {
  it('defaults to online (AI Push-to-Talk Mic mode, manual input hidden)', () => {
    const state = networkReducer(undefined, { type: '@@INIT' });
    expect(state.isDeviceOnline).toBe(true);
    expect(state.manualOfflineMode).toBe(false);
    expect(selectIsEffectiveOffline({ network: state })).toBe(false);
    expect(selectOfflineReason({ network: state })).toBe('online');
  });

  it('automatically enables manual input mode when device loses internet', () => {
    let state = networkReducer(undefined, { type: '@@INIT' });
    state = networkReducer(state, setDeviceOnline(false));

    expect(selectIsEffectiveOffline({ network: state })).toBe(true);
    expect(selectOfflineReason({ network: state })).toBe('no-internet');

    // Automatically returns to online voice mode when internet reconnects
    state = networkReducer(state, setDeviceOnline(true));
    expect(selectIsEffectiveOffline({ network: state })).toBe(false);
    expect(selectOfflineReason({ network: state })).toBe('online');
  });

  it('stays in Offline / Manual Input mode when user explicitly enables Offline Mode in Settings even with internet', () => {
    let state = networkReducer(undefined, { type: '@@INIT' });
    state = networkReducer(state, setManualOfflineMode(true));

    expect(state.isDeviceOnline).toBe(true);
    expect(selectIsEffectiveOffline({ network: state })).toBe(true);
    expect(selectOfflineReason({ network: state })).toBe('manual');

    // Even if internet disconnects and reconnects, manual preference stays active
    state = networkReducer(state, setDeviceOnline(false));
    expect(selectIsEffectiveOffline({ network: state })).toBe(true);
    state = networkReducer(state, setDeviceOnline(true));
    expect(selectIsEffectiveOffline({ network: state })).toBe(true);
    expect(selectOfflineReason({ network: state })).toBe('manual');

    // Disabling manual offline mode returns immediately to online Push-to-Talk mode
    state = networkReducer(state, setManualOfflineMode(false));
    expect(selectIsEffectiveOffline({ network: state })).toBe(false);
    expect(selectOfflineReason({ network: state })).toBe('online');
  });

  it('pure helpers compute effective offline truth table accurately', () => {
    expect(computeEffectiveOffline(true, false)).toBe(false);
    expect(computeEffectiveOffline(true, true)).toBe(true);
    expect(computeEffectiveOffline(false, false)).toBe(true);
    expect(computeEffectiveOffline(false, true)).toBe(true);

    expect(computeOfflineReason(true, false)).toBe('online');
    expect(computeOfflineReason(true, true)).toBe('manual');
    expect(computeOfflineReason(false, false)).toBe('no-internet');
    expect(computeOfflineReason(false, true)).toBe('manual');
  });
});

