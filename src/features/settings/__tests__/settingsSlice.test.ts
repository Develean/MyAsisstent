import { describe, expect, it } from 'bun:test';
import settingsReducer, {
  cycleVoicePreset,
  deriveFallbackUsername,
  hydrateSettings,
  initialSettingsState,
  recordFocusMinutesForDate,
  setDarkMode,
  setUsername,
  setVoiceEnabled,
  toggleDarkMode,
  toggleNotificationPref,
  toggleVoiceEnabled,
} from '../settingsSlice';
import { getAppTheme, LIGHT_THEME, DARK_THEME } from '../../../shared/theme/themeTokens';
import { resolveSubjectIconKey } from '../../../shared/utils/subjectIconKey';
import userReducer, { completeOnboarding, updateProfile } from '../../user/userSlice';

describe('Aiko Dewdrop Settings, Theme & Subject Semantic Icons', () => {
  it('toggles dark mode and maps cleanly to Dewdrop light & dark theme tokens', () => {
    const darkState = settingsReducer(initialSettingsState, toggleDarkMode());
    expect(darkState.darkMode).toBe(true);
    expect(getAppTheme(darkState.darkMode)).toEqual(DARK_THEME);
    expect(DARK_THEME.canvas).toBe('#0D1628');
    expect(DARK_THEME.statusBarStyle).toBe('light');

    const lightState = settingsReducer(darkState, setDarkMode(false));
    expect(lightState.darkMode).toBe(false);
    expect(getAppTheme(lightState.darkMode)).toEqual(LIGHT_THEME);
    expect(LIGHT_THEME.canvas).toBe('#F4F7FB');
    expect(LIGHT_THEME.statusBarStyle).toBe('dark');
  });

  it('cycles Aiko voice presets Leda -> Aoede -> Puck -> Leda and toggles voiceEnabled', () => {
    let s = initialSettingsState;
    expect(s.voiceEnabled).toBe(true);
    expect(s.voicePreset).toBe('Leda');
    s = settingsReducer(s, cycleVoicePreset());
    expect(s.voicePreset).toBe('Aoede');
    s = settingsReducer(s, cycleVoicePreset());
    expect(s.voicePreset).toBe('Puck');
    s = settingsReducer(s, cycleVoicePreset());
    expect(s.voicePreset).toBe('Leda');

    s = settingsReducer(s, toggleVoiceEnabled());
    expect(s.voiceEnabled).toBe(false);
    s = settingsReducer(s, setVoiceEnabled(true));
    expect(s.voiceEnabled).toBe(true);
  });

  it('sanitizes usernames, toggles notifications, and accumulates daily focus minutes', () => {
    let s = settingsReducer(initialSettingsState, setUsername(' @Raka_Pratama! '));
    expect(s.username).toBe('raka_pratama');
    expect(deriveFallbackUsername('Raka Pratama', 'raka@pelajar.id')).toBe('rakapratama');
    expect(deriveFallbackUsername('', 'siswa.1@pelajar.id')).toBe('siswa.1');

    s = settingsReducer(s, toggleNotificationPref('aiko'));
    expect(s.notifications.aiko).toBe(true);
    s = settingsReducer(s, toggleNotificationPref('classes'));
    expect(s.notifications.classes).toBe(false);

    s = settingsReducer(s, recordFocusMinutesForDate({ dateISO: '2026-12-03', minutes: 25 }));
    s = settingsReducer(s, recordFocusMinutesForDate({ dateISO: '2026-12-03', minutes: 45 }));
    expect(s.dailyFocusMinutes['2026-12-03']).toBe(70);

    const hydrated = settingsReducer(
      initialSettingsState,
      hydrateSettings({
        darkMode: true,
        voiceEnabled: false,
        voicePreset: 'Puck',
        username: 'develean',
      })
    );
    expect(hydrated.darkMode).toBe(true);
    expect(hydrated.voiceEnabled).toBe(false);
    expect(hydrated.voicePreset).toBe('Puck');
    expect(hydrated.username).toBe('develean');
  });

  it('maps distinct semantic subject icons instead of identical book icons', () => {
    expect(resolveSubjectIconKey('Matematika Wajib')).toBe('math');
    expect(resolveSubjectIconKey('Fisika')).toBe('physics');
    expect(resolveSubjectIconKey('Kimia')).toBe('chemistry');
    expect(resolveSubjectIconKey('Biologi')).toBe('biology');
    expect(resolveSubjectIconKey('Bahasa Inggris')).toBe('english');
    expect(resolveSubjectIconKey('Sejarah Indonesia')).toBe('history');
    expect(resolveSubjectIconKey('Informatika TIK')).toBe('tech');
    expect(resolveSubjectIconKey('Lainnya')).toBe('book');
  });

  it('sanitizes username in userSlice.updateProfile and marks onboarding complete', () => {
    const baseUser = userReducer(undefined, { type: '@@INIT' });
    expect(baseUser.hasCompletedOnboarding).toBe(false);

    const updated = userReducer(
      baseUser,
      updateProfile({ name: ' Raka Pratama ', username: ' @Raka_Pratama! ', school: ' SMAN 3 ', grade: ' XI IPA 2 ' })
    );
    expect(updated.name).toBe('Raka Pratama');
    expect(updated.username).toBe('raka_pratama');
    expect(updated.school).toBe('SMAN 3');
    expect(updated.grade).toBe('XI IPA 2');

    const completed = userReducer(
      updated,
      completeOnboarding({ name: 'Raka', school: 'SMAN 3', grade: 'XI IPA 2' })
    );
    expect(completed.hasCompletedOnboarding).toBe(true);
  });
});
