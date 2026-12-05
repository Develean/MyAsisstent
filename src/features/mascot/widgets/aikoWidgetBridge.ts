import { Platform } from 'react-native';
import { aikoWidgetDriver } from './AikoStreakWidget';
import type { AikoStreakWidgetProps } from './AikoStreakWidget.types';

export interface BuildWidgetSnapshotInput {
  streakDays: number;
  activeTasksCount?: number;
}

export interface WidgetInstallResult {
  synced: boolean;
  isNativeReady: boolean;
  title: string;
  message: string;
}

export function buildAikoWidgetSnapshot({
  streakDays,
  activeTasksCount = 0,
}: BuildWidgetSnapshotInput): AikoStreakWidgetProps {
  const safeStreak = Math.max(0, Math.floor(Number(streakDays) || 0));
  const safeTasks = Math.max(0, Math.floor(Number(activeTasksCount) || 0));

  const encouragement =
    safeStreak >= 14
      ? 'Luar biasa! Jaga ritme belajarmu.'
      : safeStreak >= 7
        ? 'Seminggu penuh! Aiko bangga padamu.'
        : safeStreak >= 1
          ? 'Aiko menyemangatimu hari ini!'
          : 'Mulai streak belajarmu hari ini!';

  const tasksBadge =
    safeTasks > 0
      ? `${safeTasks} tugas aktif menunggu`
      : 'Semua tugas aman terkendali';

  return {
    streakDays: safeStreak,
    streakCaption: safeStreak === 1 ? 'hari beruntun' : 'hari beruntun',
    encouragement,
    tasksBadge,
  };
}

export const AikoWidgetBridge = {
  isNativeSupported(): boolean {
    return aikoWidgetDriver.isNativeSupported;
  },

  syncStreakSnapshot(input: BuildWidgetSnapshotInput): boolean {
    const payload = buildAikoWidgetSnapshot(input);
    const updated = aikoWidgetDriver.updateSnapshot(payload);
    if (updated) {
      aikoWidgetDriver.reload();
    }
    return updated;
  },

  requestSetup(input: BuildWidgetSnapshotInput): WidgetInstallResult {
    const synced = this.syncStreakSnapshot(input);
    const isNativeReady = this.isNativeSupported();

    if (isNativeReady && synced) {
      const steps =
        Platform.OS === 'ios'
          ? 'Tekan lama layar utama iPhone/iPad → ketuk "+" di pojok kiri atas → cari "MyAsisten" lalu pilih widget "Streak Aiko".'
          : 'Tekan lama ruang kosong di layar utama Android → pilih "Widget" → cari "MyAsisten" lalu seret "Streak Aiko" ke layar utama.';

      return {
        synced: true,
        isNativeReady: true,
        title: 'Widget Streak Aiko Siap Dipasang',
        message: `Data streak (${Math.max(0, Math.floor(input.streakDays))} hari) sudah disinkronkan. ${steps}`,
      };
    }

    if (Platform.OS === 'web') {
      return {
        synced: false,
        isNativeReady: false,
        title: 'Buka di Aplikasi Android / iOS',
        message:
          'Modul expo-widgets sudah terpasang. Untuk memasang widget "Streak Aiko" di layar utama, jalankan aplikasi pada build native Android/iOS.',
      };
    }

    return {
      synced: false,
      isNativeReady: false,
      title: 'Perlu Development Build Native',
      message:
        'Modul expo-widgets sudah terpasang, tetapi Expo Go tidak mendukung widget layar utama. Jalankan "npx expo run:android" atau "npx expo run:ios" (atau EAS Build) untuk menampilkan widget "Streak Aiko".',
    };
  },
};

