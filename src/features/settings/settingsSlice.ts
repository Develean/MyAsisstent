import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type AikoVoicePresetId = 'Leda' | 'Aoede' | 'Puck';

export interface AikoVoiceOption {
  id: AikoVoicePresetId;
  label: string;
  subtitle: string;
}

export const AIKO_VOICE_OPTIONS: AikoVoiceOption[] = [
  { id: 'Leda', label: 'Leda', subtitle: 'Ceria dan santai' },
  { id: 'Aoede', label: 'Aoede', subtitle: 'Tenang dan jernih' },
  { id: 'Puck', label: 'Puck', subtitle: 'Ringan dan lincah' },
];

export interface NotificationPrefs {
  classes: boolean;
  exams: boolean;
  focus: boolean;
  aiko: boolean;
}

export interface SettingsState {
  darkMode: boolean;
  voiceEnabled: boolean;
  voicePreset: AikoVoicePresetId;
  username: string;
  notifications: NotificationPrefs;
  /** Focus minutes recorded per ISO date string (YYYY-MM-DD) for weekly bar chart */
  dailyFocusMinutes: Record<string, number>;
  /** Last celebrated streak key ("YYYY-MM-DD:N") to ensure M7 never fires twice for the same streak (Bab 11.1) */
  lastCelebratedStreakKey: string;
  /** Version tag of dismissed M5 Home widget invite card (Bab 9.1 & 9.3) */
  widgetInviteDismissedVersion: string | null;
}

export const initialSettingsState: SettingsState = {
  darkMode: false,
  voiceEnabled: true,
  voicePreset: 'Leda',
  username: '',
  notifications: {
    classes: true,
    exams: true,
    focus: true,
    aiko: false,
  },
  dailyFocusMinutes: {},
  lastCelebratedStreakKey: '',
  widgetInviteDismissedVersion: null,
};

export const settingsSlice = createSlice({
  name: 'settings',
  initialState: initialSettingsState,
  reducers: {
    hydrateSettings: (state, action: PayloadAction<Partial<SettingsState>>) => {
      const p = action.payload;
      if (typeof p.darkMode === 'boolean') state.darkMode = p.darkMode;
      if (typeof p.voiceEnabled === 'boolean') state.voiceEnabled = p.voiceEnabled;
      if (p.voicePreset && ['Leda', 'Aoede', 'Puck'].includes(p.voicePreset)) {
        state.voicePreset = p.voicePreset;
      }
      if (typeof p.username === 'string') state.username = p.username;
      if (p.notifications) {
        state.notifications = {
          ...state.notifications,
          ...p.notifications,
        };
      }
      if (p.dailyFocusMinutes && typeof p.dailyFocusMinutes === 'object') {
        state.dailyFocusMinutes = { ...p.dailyFocusMinutes };
      }
      if (typeof p.lastCelebratedStreakKey === 'string') {
        state.lastCelebratedStreakKey = p.lastCelebratedStreakKey;
      }
      if (
        typeof p.widgetInviteDismissedVersion === 'string' ||
        p.widgetInviteDismissedVersion === null
      ) {
        state.widgetInviteDismissedVersion = p.widgetInviteDismissedVersion;
      }
    },
    setDarkMode: (state, action: PayloadAction<boolean>) => {
      state.darkMode = action.payload;
    },
    toggleDarkMode: (state) => {
      state.darkMode = !state.darkMode;
    },
    setVoiceEnabled: (state, action: PayloadAction<boolean>) => {
      state.voiceEnabled = action.payload;
    },
    toggleVoiceEnabled: (state) => {
      state.voiceEnabled = !state.voiceEnabled;
    },
    setVoicePreset: (state, action: PayloadAction<AikoVoicePresetId>) => {
      state.voicePreset = action.payload;
    },
    cycleVoicePreset: (state) => {
      const order: AikoVoicePresetId[] = ['Leda', 'Aoede', 'Puck'];
      const idx = order.indexOf(state.voicePreset);
      state.voicePreset = order[(idx + 1) % order.length];
    },
    setUsername: (state, action: PayloadAction<string>) => {
      state.username = action.payload
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/[^a-z0-9._-]/g, '');
    },
    toggleNotificationPref: (state, action: PayloadAction<keyof NotificationPrefs>) => {
      const key = action.payload;
      state.notifications[key] = !state.notifications[key];
    },
    recordFocusMinutesForDate: (
      state,
      action: PayloadAction<{ dateISO: string; minutes: number }>
    ) => {
      const { dateISO, minutes } = action.payload;
      const safeMins = Math.max(1, Math.round(minutes));
      state.dailyFocusMinutes[dateISO] = (state.dailyFocusMinutes[dateISO] || 0) + safeMins;
    },
    markStreakCelebrated: (state, action: PayloadAction<string>) => {
      state.lastCelebratedStreakKey = action.payload;
    },
    dismissWidgetInvite: (state, action: PayloadAction<string>) => {
      state.widgetInviteDismissedVersion = action.payload;
    },
  },
});

export const {
  hydrateSettings,
  setDarkMode,
  toggleDarkMode,
  setVoiceEnabled,
  toggleVoiceEnabled,
  setVoicePreset,
  cycleVoicePreset,
  setUsername,
  toggleNotificationPref,
  recordFocusMinutesForDate,
  markStreakCelebrated,
  dismissWidgetInvite,
} = settingsSlice.actions;

export function deriveFallbackUsername(name?: string, email?: string): string {
  const fromName = (name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (fromName.length >= 2) return fromName;
  const fromEmail = (email || '')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  return fromEmail || 'pelajar';
}

export default settingsSlice.reducer;
