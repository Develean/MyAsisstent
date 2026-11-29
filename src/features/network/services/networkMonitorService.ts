import { AppState, Platform } from 'react-native';
import { SecureStorageAdapter } from '../../../shared/utils/secureStorage';
import { SUPABASE_URL, isSupabaseConfigured } from '../../auth/services/supabaseAuth';

const OFFLINE_MODE_STORAGE_KEY = 'myasisten_manual_offline_mode';
const PROBE_INTERVAL_MS = 20000;
const PROBE_TIMEOUT_MS = 4500;

/**
 * Lightweight internet reachability check for native mobile (and fallback verification).
 * Any HTTP response from a known endpoint proves network connectivity; only network/abort throws indicate offline.
 */
export const probeInternetConnectivity = async (): Promise<boolean> => {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  const probeUrl =
    isSupabaseConfigured && SUPABASE_URL
      ? `${SUPABASE_URL}/auth/v1/health`
      : 'https://clients3.google.com/generate_204';

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS) : null;

  try {
    await fetch(probeUrl, {
      method: 'GET',
      cache: 'no-store',
      ...(Platform.OS === 'web' ? { mode: 'no-cors' as RequestMode } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const NetworkMonitorService = {
  async loadManualOfflinePreference(): Promise<boolean> {
    try {
      const saved = await SecureStorageAdapter.getItem(OFFLINE_MODE_STORAGE_KEY);
      return saved === '1';
    } catch {
      return false;
    }
  },

  async saveManualOfflinePreference(enabled: boolean): Promise<void> {
    try {
      await SecureStorageAdapter.setItem(OFFLINE_MODE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // Best-effort persistence
    }
  },

  /**
   * Starts real-time cross-platform connectivity monitoring and returns a cleanup function.
   * - Web: Instant `online` / `offline` browser events + `navigator.onLine`.
   * - Mobile: AppState foreground probe + periodic lightweight reachability check.
   */
  subscribeConnectivity(onStatusChange: (isOnline: boolean) => void): () => void {
    let active = true;
    const emit = (online: boolean) => {
      if (active) onStatusChange(online);
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const readNavigatorOnline = () =>
        typeof navigator !== 'undefined' ? navigator.onLine !== false : true;

      emit(readNavigatorOnline());

      const handleOnline = () => emit(true);
      const handleOffline = () => emit(false);

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        active = false;
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    // Native Android / iOS: initial probe + AppState foreground + periodic probe
    const runProbe = async () => {
      const online = await probeInternetConnectivity();
      emit(online);
    };

    runProbe();
    const interval = setInterval(runProbe, PROBE_INTERVAL_MS);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        runProbe();
      }
    });

    return () => {
      active = false;
      clearInterval(interval);
      appStateSub.remove();
    };
  },
};

