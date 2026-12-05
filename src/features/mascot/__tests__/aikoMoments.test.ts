import { describe, expect, it } from 'bun:test';
import {
  AIKO_LOADING_SUBTITLES,
  AIKO_LOADING_THRESHOLD_MS,
  AIKO_MOMENT_TEXTS,
  buildStreakWeekStrip,
  getAikoLoadingSubtitle,
  resolveAikoRiveInputs,
} from '../services/aikoRiveMapper';
import { calculateFocusExp } from '../../focus/focusExp';
import userReducer, {
  dismissPendingStreakCelebration,
  recordDailyActivity,
  revealPendingStreakCelebration,
  setUserProfile,
} from '../../user/userSlice';
import settingsReducer, {
  dismissWidgetInvite,
  initialSettingsState,
  markStreakCelebrated,
} from '../../settings/settingsSlice';
import { getDateOnlyString } from '../../../shared/utils/dateUtils';

describe('Aiko Duolingo-Pattern Moments (M1-M8) Contract & Logic', () => {
  it('matches all 6 Lampiran A Focus EXP duration examples exactly', () => {
    const cases = [
      { mins: 10, totalExp: 8, bonusExp: 0, tierLabel: null },
      { mins: 25, totalExp: 20, bonusExp: 0, tierLabel: null },
      { mins: 30, totalExp: 28, bonusExp: 4, tierLabel: 'Fokus stabil' },
      { mins: 50, totalExp: 50, bonusExp: 10, tierLabel: 'Fokus dalam' },
      { mins: 60, totalExp: 66, bonusExp: 18, tierLabel: 'Sesi panjang' },
      { mins: 90, totalExp: 100, bonusExp: 28, tierLabel: 'Maraton fokus' },
    ];

    for (const c of cases) {
      const res = calculateFocusExp(c.mins);
      expect(res.totalExp).toBe(c.totalExp);
      expect(res.bonusExp).toBe(c.bonusExp);
      expect(res.tierLabel).toBe(c.tierLabel);
      expect(res.durationMinutes).toBe(c.mins);
    }
  });

  it('enforces M4 closed 4-item loading subtitle table and 600ms threshold (Bab 8)', () => {
    expect(AIKO_LOADING_THRESHOLD_MS).toBe(600);
    expect(Object.keys(AIKO_LOADING_SUBTITLES)).toHaveLength(4);
    expect(getAikoLoadingSubtitle('app_init')).toBe(
      'Menyiapkan jadwal, tugas, dan sesi fokusmu...'
    );
    expect(getAikoLoadingSubtitle('post_onboarding')).toBe(
      'Sebentar, Aiko menyiapkan ruang belajarmu...'
    );
    expect(getAikoLoadingSubtitle('post_login')).toBe('Mengambil data belajarmu...');
    expect(getAikoLoadingSubtitle('focus_prepare')).toBe('Menyiapkan timer dan tugasmu...');
    expect(getAikoLoadingSubtitle(undefined)).toBe(
      'Menyiapkan jadwal, tugas, dan sesi fokusmu...'
    );
  });

  it('builds honest Monday-Sunday stripHari: Monday shows 1 checked + 6 empty (Bab 11.5 & 11.7)', () => {
    // 2026-12-07 is a Monday
    const mondayStrip = buildStreakWeekStrip({
      todayISO: '2026-12-07',
      lastActiveDate: '2026-12-07',
      dailyFocusMinutes: { '2026-12-06': 25 }, // Previous week Sunday — must NOT appear in new week
    });

    expect(mondayStrip.map((c) => c.label)).toEqual(['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mn']);
    expect(mondayStrip[0].status).toBe('today');
    expect(mondayStrip.slice(1).every((c) => c.status === 'empty')).toBe(true);
  });

  it('marks past days in stripHari ONLY when verified by app activity data (never guesses from streakDays)', () => {
    // 2026-12-10 is a Thursday (Sn=07, Sl=08, Rb=09, Km=10)
    const thuStrip = buildStreakWeekStrip({
      todayISO: '2026-12-10',
      lastActiveDate: '2026-12-08',
      dailyFocusMinutes: { '2026-12-07': 30 },
    });

    expect(thuStrip[0].status).toBe('active_past'); // Mon 07 -> in dailyFocusMinutes
    expect(thuStrip[1].status).toBe('active_past'); // Tue 08 -> matches lastActiveDate
    expect(thuStrip[2].status).toBe('empty'); // Wed 09 -> unverified, must stay empty!
    expect(thuStrip[3].status).toBe('today'); // Thu 10 -> today
    expect(thuStrip[4].status).toBe('empty'); // Fri 11 -> future
    expect(thuStrip[5].status).toBe('empty'); // Sat 12 -> future
    expect(thuStrip[6].status).toBe('empty'); // Sun 13 -> future
  });

  it('triggers M7 pendingStreakCelebration strictly on genuine streakDays changes (Bab 11.1)', () => {
    const today = getDateOnlyString(0);
    const yesterday = getDateOnlyString(-1);
    const threeDaysAgo = getDateOnlyString(-3);

    // 1. First activity ever -> streak 0 -> 1 (deferred for M6 -> M7 handoff)
    let state = userReducer(undefined, recordDailyActivity({ deferReveal: true }));
    expect(state.streakDays).toBe(1);
    expect(state.pendingStreakCelebration).toEqual({
      streakDays: 1,
      streakPrev: 0,
      dateISO: today,
      readyToShow: false,
    });

    // Reveal after M6 KLAIM EXP
    state = userReducer(state, revealPendingStreakCelebration());
    expect(state.pendingStreakCelebration?.readyToShow).toBe(true);

    // Dismiss after AKU BERKOMITMEN
    state = userReducer(state, dismissPendingStreakCelebration());
    expect(state.pendingStreakCelebration).toBeNull();

    // 2. Second activity on same day -> MUST NOT re-trigger M7
    state = userReducer(state, recordDailyActivity());
    expect(state.streakDays).toBe(1);
    expect(state.pendingStreakCelebration).toBeNull();

    // 3. Consecutive day -> streak 3 -> 4
    state = userReducer(
      state,
      setUserProfile({
        ...state,
        streakDays: 3,
        lastActiveDate: yesterday,
        pendingStreakCelebration: null,
      })
    );
    state = userReducer(state, recordDailyActivity());
    expect(state.streakDays).toBe(4);
    expect(state.pendingStreakCelebration).toEqual({
      streakDays: 4,
      streakPrev: 3,
      dateISO: today,
      readyToShow: true,
    });

    // 4. After >1 day gap -> resets to 1 with streakPrev 0
    state = userReducer(
      state,
      setUserProfile({
        ...state,
        streakDays: 5,
        lastActiveDate: threeDaysAgo,
        pendingStreakCelebration: null,
      })
    );
    state = userReducer(state, recordDailyActivity());
    expect(state.streakDays).toBe(1);
    expect(state.pendingStreakCelebration).toEqual({
      streakDays: 1,
      streakPrev: 0,
      dateISO: today,
      readyToShow: true,
    });

    // 5. Same-day profile stuck at streakDays 0 -> heals to 1 immediately on login/activity
    state = userReducer(
      state,
      setUserProfile({
        ...state,
        streakDays: 0,
        lastActiveDate: today,
        pendingStreakCelebration: null,
      })
    );
    state = userReducer(state, recordDailyActivity());
    expect(state.streakDays).toBe(1);
    expect(state.pendingStreakCelebration?.streakDays).toBe(1);
  });

  it('persists lastCelebratedStreakKey and widgetInviteDismissedVersion in settingsSlice', () => {
    let s = settingsReducer(initialSettingsState, markStreakCelebrated('2026-12-05:1'));
    expect(s.lastCelebratedStreakKey).toBe('2026-12-05:1');
    s = settingsReducer(s, dismissWidgetInvite('v1'));
    expect(s.widgetInviteDismissedVersion).toBe('v1');
  });

  it('maps Bab 14 ViewModel moment properties accurately in resolveAikoRiveInputs', () => {
    const reading = resolveAikoRiveInputs({
      pose: 'senang',
      isReading: true,
      streakDays: 4,
      streakPrev: 3,
      totalExp: 50,
      bonusExp: 10,
      tierLabel: 'Fokus dalam',
      durationMinutes: 50,
    });

    expect(reading.isReading).toBe(true);
    expect(reading.stateKey).toBe('catatan');
    expect(reading.stateId).toBe(4);
    expect(reading.streakDays).toBe(4);
    expect(reading.streakPrev).toBe(3);
    expect(reading.totalExp).toBe(50);
    expect(reading.bonusExp).toBe(10);
    expect(reading.tierLabel).toBe('Fokus dalam');
    expect(reading.durationMinutes).toBe(50);
  });

  it('enforces exact Lampiran B copy with zero forbidden Duolingo strings', () => {
    expect(AIKO_MOMENT_TEXTS.m1Tagline).toBe('Asisten Belajar & Jadwal Pintar bersama Aiko');
    expect(AIKO_MOMENT_TEXTS.m1PrimaryCta).toBe('MULAI');
    expect(AIKO_MOMENT_TEXTS.m1SecondaryCta).toBe('SAYA SUDAH PUNYA AKUN');
    expect(AIKO_MOMENT_TEXTS.m2Bubble).toBe('Halo! Aku Aiko!');
    expect(AIKO_MOMENT_TEXTS.m2m3NextCta).toBe('Lanjut');
    expect(AIKO_MOMENT_TEXTS.m3Bubble).toBe(
      'Cuma 2 langkah cepat, terus kita mulai belajar!'
    );
    expect(AIKO_MOMENT_TEXTS.m5Bubble).toBe(
      'Dan aku akan menyemangatimu dari layar utamamu!'
    );
    expect(AIKO_MOMENT_TEXTS.m5PrimaryCta).toBe('SILAKAN, AIKO');
    expect(AIKO_MOMENT_TEXTS.m5SecondaryCta).toBe('JANGAN SEKARANG');
    expect(AIKO_MOMENT_TEXTS.m6Title).toBe('Sesi fokus selesai!');
    expect(AIKO_MOMENT_TEXTS.m6PrimaryCta).toBe('KLAIM EXP');
    expect(AIKO_MOMENT_TEXTS.m7m8Bubble).toBe(
      'Streak baru terlahir! Belajar tiap hari untuk memupuk kebiasaan.'
    );
    expect(AIKO_MOMENT_TEXTS.m7m8NumberLabel).toBe('hari beruntun');
    expect(AIKO_MOMENT_TEXTS.m7m8PrimaryCta).toBe('AKU BERKOMITMEN');

    const allCopy = Object.values(AIKO_MOMENT_TEXTS).join(' ');
    expect(allCopy).not.toContain('GET STARTED');
    expect(allCopy).not.toContain('CONTINUE');
    expect(allCopy).not.toContain('PESAT');
    expect(allCopy).not.toContain('9 pertanyaan');
    expect(allCopy.toLowerCase()).not.toContain('runtunan');
  });
});
