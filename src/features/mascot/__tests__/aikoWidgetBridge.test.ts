import { describe, expect, it } from 'bun:test';
import {
  AikoWidgetBridge,
  buildAikoWidgetSnapshot,
} from '../widgets/aikoWidgetBridge';

describe('AikoWidgetBridge & Home Screen Widget Snapshot', () => {
  it('builds localized Indonesian streak snapshots for 0, 1, 7, and 14+ day streaks', () => {
    expect(buildAikoWidgetSnapshot({ streakDays: 0, activeTasksCount: 0 })).toEqual({
      streakDays: 0,
      streakCaption: 'hari beruntun',
      encouragement: 'Mulai streak belajarmu hari ini!',
      tasksBadge: 'Semua tugas aman terkendali',
    });

    expect(buildAikoWidgetSnapshot({ streakDays: 1, activeTasksCount: 3 })).toEqual({
      streakDays: 1,
      streakCaption: 'hari beruntun',
      encouragement: 'Aiko menyemangatimu hari ini!',
      tasksBadge: '3 tugas aktif menunggu',
    });

    expect(buildAikoWidgetSnapshot({ streakDays: 7, activeTasksCount: 1 }).encouragement).toBe(
      'Seminggu penuh! Aiko bangga padamu.'
    );

    expect(buildAikoWidgetSnapshot({ streakDays: 21, activeTasksCount: 0 }).encouragement).toBe(
      'Luar biasa! Jaga ritme belajarmu.'
    );
  });

  it('safely degrades when native ExpoWidgets module is unavailable (Web / Expo Go / CI)', () => {
    expect(AikoWidgetBridge.isNativeSupported()).toBe(false);
    expect(AikoWidgetBridge.syncStreakSnapshot({ streakDays: 2, activeTasksCount: 1 })).toBe(false);

    const setup = AikoWidgetBridge.requestSetup({ streakDays: 2, activeTasksCount: 1 });
    expect(setup.synced).toBe(false);
    expect(setup.isNativeReady).toBe(false);
    expect(setup.title.length).toBeGreaterThan(0);
    expect(setup.message).toContain('expo-widgets');
  });
});

