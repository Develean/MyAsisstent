import { describe, it, expect, beforeEach, mock } from 'bun:test';
import * as nodeCrypto from 'node:crypto';
import { resetWebDb } from '../../../db/webFallbackStore';

const secureStoreMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  isAvailableAsync: async () => true,
  setItemAsync: async (key: string, value: string) => {
    secureStoreMap.set(key, value);
  },
  getItemAsync: async (key: string) => secureStoreMap.get(key) ?? null,
  deleteItemAsync: async (key: string) => {
    secureStoreMap.delete(key);
  },
  setItem: (key: string, value: string) => secureStoreMap.set(key, value),
  getItem: (key: string) => secureStoreMap.get(key) ?? null,
}));

mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
    if (!array) return array;
    const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    nodeCrypto.randomFillSync(buffer);
    return array;
  },
  digestStringAsync: async (_algorithm: string, data: string): Promise<string> => {
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
}));

// Use WebFallbackStore path cleanly in test
mock.module('../../../db/client', () => ({
  getDb: () => {
    throw new Error('Test fallback');
  },
  getRawDb: () => {
    throw new Error('Test fallback');
  },
}));

const { store } = await import('../../../store/store');
const { clearSession } = await import('../../auth/authSlice');
const {
  executeAiToolCall,
  buildVoiceContextSnapshot,
  interpretVoiceAudio,
  sanitizeVoiceTranscript,
  synthesizeGeminiVoiceReply,
} = await import('../services/aiCommandExecutor');
const { LocalDataRepository } = await import('../../../db/repository');

describe('aiCommandExecutor - Full App Command Layer', () => {
  beforeEach(() => {
    secureStoreMap.clear();
    resetWebDb();
    store.dispatch(clearSession());
  });

  it('executes add_schedule and auto-creates subject in Redux + repository + triggers Drive sync', () => {
    let driveSyncTriggered = false;

    const outcome = executeAiToolCall(
      {
        tool: 'add_schedule',
        args: {
          subjectName: 'Matematika',
          dayOfWeek: 'Senin',
          startTime: '08:00',
          endTime: '09:30',
          room: 'R101',
        },
        riskLevel: 'medium',
        label: 'Set Jadwal Matematika',
      },
      {
        dispatch: store.dispatch,
        getState: store.getState,
        onBackgroundDriveSync: () => {
          driveSyncTriggered = true;
        },
      }
    );

    expect(outcome.ok).toBe(true);
    expect(outcome.mutatedData).toBe(true);
    expect(driveSyncTriggered).toBe(true);

    const state = store.getState();
    expect(state.schedule.subjects.length).toBe(1);
    expect(state.schedule.schedules.length).toBe(1);
    expect(state.schedule.schedules[0].dayOfWeek).toBe('Senin');
    expect(LocalDataRepository.loadSchedules().length).toBe(1);
  });

  it('executes create_task with auto subtasks and complete_task awarding +20 EXP', () => {
    let notifScheduled = false;

    const createRes = executeAiToolCall(
      {
        tool: 'create_task',
        args: {
          title: 'PR Fisika Bab 3',
          deadlineDate: '2026-12-05',
          deadlineTime: '20:00',
          priority: 'urgent',
          autoSubtasks: true,
        },
        riskLevel: 'medium',
        label: 'Tambah Tugas',
      },
      {
        dispatch: store.dispatch,
        getState: store.getState,
        onScheduleTaskNotification: () => {
          notifScheduled = true;
        },
      }
    );

    expect(createRes.ok).toBe(true);
    expect(notifScheduled).toBe(true);
    expect(store.getState().tasks.tasks.length).toBe(1);
    expect(store.getState().tasks.tasks[0].subtasks.length).toBeGreaterThan(0);

    const completeRes = executeAiToolCall(
      {
        tool: 'complete_task',
        args: { query: 'fisika' },
        riskLevel: 'medium',
        label: 'Selesaikan Tugas',
      },
      {
        dispatch: store.dispatch,
        getState: store.getState,
      }
    );

    expect(completeRes.ok).toBe(true);
    expect(store.getState().tasks.tasks[0].isCompleted).toBe(true);
    expect(store.getState().user.currentExp).toBeGreaterThanOrEqual(20);
  });

  it('executes create_exam, add_note, start_focus (with tab navigation), and query_summary', () => {
    let navigatedTo = '';

    const examRes = executeAiToolCall(
      {
        tool: 'create_exam',
        args: { title: 'UTS Biologi', examDate: '2026-12-10' },
        riskLevel: 'medium',
        label: 'Set Ujian',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(examRes.ok).toBe(true);
    expect(store.getState().schedule.exams.length).toBe(1);

    const noteRes = executeAiToolCall(
      {
        tool: 'add_note',
        args: { content: 'Hafalkan rumus trigonometri' },
        riskLevel: 'medium',
        label: 'Simpan Catatan',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(noteRes.ok).toBe(true);
    expect(store.getState().notes.notes.length).toBe(1);

    const focusRes = executeAiToolCall(
      {
        tool: 'start_focus',
        args: { minutes: 40 },
        riskLevel: 'low',
        label: 'Mulai Fokus',
      },
      {
        dispatch: store.dispatch,
        getState: store.getState,
        onNavigateTab: (tab) => {
          navigatedTo = tab;
        },
      }
    );
    expect(focusRes.ok).toBe(true);
    expect(store.getState().focus.durationMinutes).toBe(40);
    expect(store.getState().focus.isRunning).toBe(true);
    expect(navigatedTo).toBe('Fokus');

    const summaryRes = executeAiToolCall(
      {
        tool: 'query_summary',
        args: { topic: 'exams' },
        riskLevel: 'low',
        label: 'Cek Ujian',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(summaryRes.ok).toBe(true);
    expect(summaryRes.summary).toContain('UTS Biologi');
  });

  it('interpretVoiceAudio sends multimodal audio to Gemini 3.8 Flash Edge Function and parses transcript + toolCalls', async () => {
    const originalFetch = globalThis.fetch;
    let capturedBody: any = null;

    globalThis.fetch = (async (_url: any, init: any) => {
      capturedBody = JSON.parse(init?.body || '{}');
      return new Response(
        JSON.stringify({
          transcript: 'Set jadwal Kimia hari Rabu jam 10 sampai 11',
          replyText: 'Siap, jadwal Kimia ditambahkan.',
          model: 'gemini-3.8-flash',
          toolCalls: [
            {
              tool: 'add_schedule',
              args: {
                subjectName: 'Kimia',
                dayOfWeek: 'Rabu',
                startTime: '10:00',
                endTime: '11:00',
              },
              riskLevel: 'medium',
              label: 'Tambah Jadwal Kimia',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as any;

    try {
      const snapshot = buildVoiceContextSnapshot(store.getState());
      const res = await interpretVoiceAudio('UklGRg==', 'audio/webm', snapshot, {
        supabaseUrl: 'https://example.supabase.co',
        accessToken: 'test-jwt-token',
      });

      expect(res.ok).toBe(true);
      expect(capturedBody.audioBase64).toBe('UklGRg==');
      expect(capturedBody.audioMimeType).toBe('audio/webm');
      expect(res.intent?.usedCloudAi).toBe(true);
      expect(res.intent?.model).toBe('gemini-3.8-flash');
      expect(res.intent?.transcript).toContain('Kimia');
      expect(res.intent?.toolCalls.length).toBe(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('interpretVoiceAudio returns clear setup guidance on missing session, HTTP 404, and HTTP 503', async () => {
    const snapshot = buildVoiceContextSnapshot(store.getState());
    const unauthRes = await interpretVoiceAudio('UklGRg==', 'audio/webm', snapshot, {
      supabaseUrl: 'https://example.supabase.co',
      accessToken: null,
    });
    expect(unauthRes.ok).toBe(false);
    expect(unauthRes.error).toContain('login');

    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () => new Response('{}', { status: 404 })) as any;
      const notDeployed = await interpretVoiceAudio('UklGRg==', 'audio/webm', snapshot, {
        supabaseUrl: 'https://example.supabase.co',
        accessToken: 'tok',
      });
      expect(notDeployed.ok).toBe(false);
      expect(notDeployed.error).toContain('voice-assistant');

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
          status: 503,
        })) as any;
      const noKey = await interpretVoiceAudio('UklGRg==', 'audio/webm', snapshot, {
        supabaseUrl: 'https://example.supabase.co',
        accessToken: 'tok',
      });
      expect(noKey.ok).toBe(false);
      expect(noKey.error).toContain('GEMINI_API_KEY');

      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            error: 'Gemini HTTP 503',
            detail: '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
          }),
          { status: 502 }
        )) as any;
      const overloaded = await interpretVoiceAudio('UklGRg==', 'audio/webm', snapshot, {
        supabaseUrl: 'https://example.supabase.co',
        accessToken: 'tok',
      });
      expect(overloaded.ok).toBe(false);
      expect(overloaded.error).toContain('lonjakan trafik');
      expect(overloaded.error).not.toContain('"status"');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('sanitizeVoiceTranscript blocks leaked internal prompt/context JSON and keeps genuine user speech', () => {
    expect(sanitizeVoiceTranscript('Set jadwal Matematika jam 8')).toBe('Set jadwal Matematika jam 8');
    expect(
      sanitizeVoiceTranscript(
        'Dengarkan audio perintah pelajar Indonesia di atas. {"todayDate":"2026-11-28","activeTasksCount":0}'
      )
    ).toBe('(Perintah Suara)');
    expect(sanitizeVoiceTranscript('{"todayDate":"2026-11-28"}')).toBe('(Perintah Suara)');
    expect(sanitizeVoiceTranscript('   ')).toBe('(Perintah Suara)');
  });

  it('synthesizeGeminiVoiceReply requests natural Gemini TTS WAV audio via Edge Function', async () => {
    const originalFetch = globalThis.fetch;
    let sentBody: any = null;
    globalThis.fetch = (async (_url: any, init: any) => {
      sentBody = JSON.parse(init?.body || '{}');
      return new Response(
        JSON.stringify({
          audioBase64: 'UklGRiQAAABXQVZF',
          mimeType: 'audio/wav',
          model: 'gemini-3.8-flash-lite-tts',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as any;

    try {
      const res = await synthesizeGeminiVoiceReply('Halo, ada yang bisa kubantu?', {
        supabaseUrl: 'https://example.supabase.co',
        accessToken: 'tok',
      });
      expect(res.ok).toBe(true);
      expect(sentBody.action).toBe('tts');
      expect(sentBody.voiceName).toBe('Leda');
      expect(res.mimeType).toBe('audio/wav');
      expect(res.audioBase64).toBe('UklGRiQAAABXQVZF');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('executes update_schedule, update_task, update_exam, specificDate schedules, and flags conflicts automatically', () => {
    // 1. Add schedule with specificDate & conflicting second schedule
    const s1 = executeAiToolCall(
      {
        tool: 'add_schedule',
        args: {
          subjectName: 'Matematika',
          specificDate: '2026-12-05',
          startTime: '08:00',
          endTime: '09:30',
          room: 'R1',
        },
        riskLevel: 'medium',
        label: 'Set Jadwal',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(s1.ok).toBe(true);
    expect(store.getState().schedule.schedules[0].specificDate).toBe('2026-12-05');

    const s2 = executeAiToolCall(
      {
        tool: 'add_schedule',
        args: {
          subjectName: 'Fisika',
          specificDate: '2026-12-05',
          startTime: '09:00',
          endTime: '10:30',
        },
        riskLevel: 'medium',
        label: 'Set Jadwal Bentrok',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(s2.ok).toBe(true);
    expect(s2.hasConflict).toBe(true);
    expect(s2.summary).toContain('bentrok');

    // 2. Update schedule time to resolve overlap
    const uSch = executeAiToolCall(
      {
        tool: 'update_schedule',
        args: { query: 'fisika', startTime: '10:00', endTime: '11:30', room: 'Lab 1' },
        riskLevel: 'medium',
        label: 'Geser Jadwal',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(uSch.ok).toBe(true);
    expect(uSch.hasConflict).toBe(false);
    const updatedFisika = store
      .getState()
      .schedule.schedules.find((s) => s.subject.name === 'Fisika');
    expect(updatedFisika?.startTime).toBe('10:00');
    expect(updatedFisika?.subject.room).toBe('Lab 1');

    // 3. Create & update task + exam
    executeAiToolCall(
      {
        tool: 'create_task',
        args: { title: 'PR Kimia', deadlineDate: '2026-12-05', priority: 'normal' },
        riskLevel: 'medium',
        label: 'Tambah Tugas',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    const uTask = executeAiToolCall(
      {
        tool: 'update_task',
        args: { query: 'kimia', newTitle: 'PR Kimia Bab 5', priority: 'urgent', deadlineDate: '2026-12-08' },
        riskLevel: 'medium',
        label: 'Ubah Tugas',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(uTask.ok).toBe(true);
    expect(store.getState().tasks.tasks[0].title).toBe('PR Kimia Bab 5');
    expect(store.getState().tasks.tasks[0].priority).toBe('urgent');

    executeAiToolCall(
      {
        tool: 'create_exam',
        args: { title: 'UTS Sejarah', examDate: '2026-12-10' },
        riskLevel: 'medium',
        label: 'Set Ujian',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    const uExam = executeAiToolCall(
      {
        tool: 'update_exam',
        args: { query: 'sejarah', newTitle: 'UAS Sejarah', examDate: '2026-12-15' },
        riskLevel: 'medium',
        label: 'Ubah Ujian',
      },
      { dispatch: store.dispatch, getState: store.getState }
    );
    expect(uExam.ok).toBe(true);
    expect(store.getState().schedule.exams[0].title).toBe('UAS Sejarah');
    expect(store.getState().schedule.exams[0].examDate).toBe('2026-12-15');
  });
});

