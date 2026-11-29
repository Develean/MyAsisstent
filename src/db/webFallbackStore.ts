/**
 * Lightweight localStorage-backed persistence fallback used ONLY on Web browsers
 * where expo-sqlite's synchronous worker (SharedArrayBuffer) is unavailable.
 * Native Android/iOS builds always use real SQLite via expo-sqlite.
 */

const WEB_DB_KEY = 'myasisten_web_db_v1';

export interface WebDbAccount {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  salt: string;
  needs_credentials: number;
  auth_provider: 'email' | 'google';
  avatar_url: string;
  created_at: string;
  last_login: string;
}

export interface WebDbSession {
  user_id: number;
  token_hash: string;
  logged_in_at: string;
}

export interface WebDbState {
  user_account: WebDbAccount | null;
  active_session: WebDbSession | null;
  auth_rate_limit: { failed_attempts: number; locked_until_ms: number };
  user_profile: any | null;
  subjects: any[];
  schedules: any[];
  tasks: any[];
  subtasks: any[];
  exams: any[];
  notes: any[];
  offline_drive_sync_queue: any[];
  nextQueueId: number;
}

const createEmptyState = (): WebDbState => ({
  user_account: null,
  active_session: null,
  auth_rate_limit: { failed_attempts: 0, locked_until_ms: 0 },
  user_profile: null,
  subjects: [],
  schedules: [],
  tasks: [],
  subtasks: [],
  exams: [],
  notes: [],
  offline_drive_sync_queue: [],
  nextQueueId: 1,
});

let memoryFallbackState: WebDbState | null = null;

const getWebStorage = (): Storage | null => {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage;
    }
  } catch {}
  return null;
};

export const readWebDb = (): WebDbState => {
  const storage = getWebStorage();
  if (storage) {
    try {
      const raw = storage.getItem(WEB_DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...createEmptyState(), ...parsed };
      }
    } catch {}
  }
  if (!memoryFallbackState) {
    memoryFallbackState = createEmptyState();
  }
  return memoryFallbackState;
};

export const writeWebDb = (state: WebDbState): void => {
  memoryFallbackState = state;
  const storage = getWebStorage();
  if (storage) {
    try {
      storage.setItem(WEB_DB_KEY, JSON.stringify(state));
    } catch {}
  }
};

export const resetWebDb = (): void => {
  memoryFallbackState = createEmptyState();
  const storage = getWebStorage();
  if (storage) {
    try {
      storage.removeItem(WEB_DB_KEY);
    } catch {}
  }
};

