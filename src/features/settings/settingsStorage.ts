import { SecureStorageAdapter } from '../../shared/utils/secureStorage';
import type { SettingsState } from './settingsSlice';

const SETTINGS_STORAGE_KEY = 'myasisten_app_settings_v1';

export const SettingsStorage = {
  async load(): Promise<Partial<SettingsState> | null> {
    try {
      const raw = await SecureStorageAdapter.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<SettingsState>;
    } catch {
      return null;
    }
  },
  async save(settings: SettingsState): Promise<void> {
    try {
      await SecureStorageAdapter.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {}
  },
};

