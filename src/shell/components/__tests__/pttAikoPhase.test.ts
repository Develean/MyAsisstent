import { describe, it, expect } from 'bun:test';
import { resolvePttAikoPhase } from '../pttAikoPhase';

describe('resolvePttAikoPhase', () => {
  it('climbs into listening pose when user holds or listens on mic', () => {
    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: false,
        isTabPttListening: false,
        isTabPttHolding: true,
        isTabPttProcessing: false,
        statusPillTone: 'processing',
      })
    ).toBe('listening');

    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: false,
        isTabPttListening: true,
        isTabPttHolding: true,
        isTabPttProcessing: false,
        statusPillTone: null,
      })
    ).toBe('listening');
  });

  it('transitions directly from listening into thinking pose when processing speech', () => {
    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: false,
        isTabPttListening: false,
        isTabPttHolding: false,
        isTabPttProcessing: true,
        statusPillTone: 'processing',
      })
    ).toBe('thinking');
  });

  it('shows reply companion phase on assistant reply and hides on idle/info/offline', () => {
    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: false,
        isTabPttListening: false,
        isTabPttProcessing: false,
        statusPillTone: 'reply',
      })
    ).toBe('reply');

    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: false,
        isTabPttListening: false,
        isTabPttProcessing: false,
        statusPillTone: 'info',
      })
    ).toBe('hidden');

    expect(
      resolvePttAikoPhase({
        isEffectiveOffline: true,
        isTabPttListening: true,
        isTabPttHolding: true,
        isTabPttProcessing: false,
        statusPillTone: 'offline',
      })
    ).toBe('hidden');
  });
});

