import { describe, it, expect } from 'bun:test';
import { store } from '../../../store/store';
import aiChatReducer, {
  appendAiChatMessage,
  appendAiChatMessages,
  resolveAiChatConfirmation,
} from '../aiChatSlice';
import { clearSession } from '../../auth/authSlice';
import {
  buildVoiceContextSnapshot,
  enrichIntentWithLearnAccess,
  executeAiToolCall,
  NavigateTabParams,
} from '../services/aiCommandExecutor';
import { parseIndonesianVoiceCommand } from '../services/voiceCommandParser';
import { searchMicroBooksForAi } from '../../learn/services/bookSearch';

describe('AI Belajar Book Search & Voice PTT Chat History', () => {
  it('finds matching micro-books across categories and specific topics', () => {
    const mathRes = searchMicroBooksForAi('carikan buku matematika');
    expect(mathRes.matchedCategory).toBe('math');
    expect(mathRes.books.length).toBeGreaterThanOrEqual(3);
    expect(mathRes.books.every((b) => b.category === 'math')).toBe(true);

    const algoRes = searchMicroBooksForAi('carikan buku algoritma');
    expect(algoRes.books.length).toBeGreaterThanOrEqual(1);
    expect(algoRes.books[0].category).toBe('informatika');

    const timeRes = searchMicroBooksForAi('rekomendasikan buku manajemen waktu');
    expect(timeRes.books.length).toBeGreaterThanOrEqual(1);
    expect(timeRes.books[0].category).toBe('life_skill');
  });

  it('parses Indonesian book-search & Belajar navigation commands into search_books/navigate_to', () => {
    const intent = parseIndonesianVoiceCommand('carikan buku matematika dong');
    expect(intent.toolCalls).toHaveLength(1);
    expect(intent.toolCalls[0].tool).toBe('search_books');
    expect(intent.toolCalls[0].args.category).toBe('math');

    const navIntent = parseIndonesianVoiceCommand('buka menu belajar');
    expect(navIntent.toolCalls).toHaveLength(1);
    expect(navIntent.toolCalls[0].tool).toBe('navigate_to');
    expect(navIntent.toolCalls[0].args.tab).toBe('Belajar');
  });

  it('enriches cloud AI replies that missed search_books and executes navigation to Belajar', () => {
    const cloudRefusal = {
      transcript: 'tolong carikan buku peluang matematika',
      replyText: 'Maaf, aku belum bisa mengakses menu belajar.',
      toolCalls: [],
      usedCloudAi: true,
    };

    const enriched = enrichIntentWithLearnAccess(cloudRefusal);
    expect(enriched.toolCalls.some((c) => c.tool === 'search_books')).toBe(true);

    let navigatedTab = '';
    let navigatedParams: NavigateTabParams | undefined;

    const outcome = executeAiToolCall(enriched.toolCalls[0], {
      dispatch: store.dispatch,
      getState: store.getState,
      onNavigateTab: (tab, params) => {
        navigatedTab = tab;
        navigatedParams = params;
      },
    });

    expect(outcome.ok).toBe(true);
    expect(navigatedTab).toBe('Belajar');
    expect(navigatedParams?.section).toBe('pustaka');
    expect(outcome.summary.toLowerCase()).toContain('belajar');
  });

  it('includes the 25-book Belajar catalog in buildVoiceContextSnapshot', () => {
    const snapshot = buildVoiceContextSnapshot(store.getState());
    expect(Array.isArray(snapshot.learnBooks)).toBe(true);
    expect(snapshot.learnBooks.length).toBe(25);
  });

  it('records Push-to-Talk voice turns into shared aiChat Redux history and resets on logout', () => {
    let state = aiChatReducer(
      undefined,
      appendAiChatMessages([
        {
          id: 'ptt_u_1',
          role: 'user',
          text: 'Carikan buku matematika',
          source: 'voice_ptt',
        },
        {
          id: 'ptt_a_1',
          role: 'assistant',
          text: 'Ketemu 5 buku kategori Math di menu Belajar.',
          source: 'voice_ptt',
          badges: ['Belajar · 5 Buku'],
          navAction: {
            tab: 'Belajar',
            params: { section: 'pustaka', category: 'math' },
            label: 'Buka di Menu Belajar',
          },
        },
      ])
    );

    expect(state.messages).toHaveLength(2);
    expect(state.messages[0].source).toBe('voice_ptt');
    expect(state.messages[1].navAction?.tab).toBe('Belajar');

    state = aiChatReducer(
      state,
      appendAiChatMessage({
        id: 'ptt_confirm_1',
        role: 'assistant',
        text: 'Yakin hapus tugas?',
        source: 'voice_ptt',
        confirmationKind: 'danger',
      })
    );
    state = aiChatReducer(
      state,
      resolveAiChatConfirmation({ id: 'ptt_confirm_1', status: 'confirmed' })
    );
    expect(state.messages[2].confirmationResolved).toBe('confirmed');

    // Verify store integration & clearSession zero-data-retention
    store.dispatch(
      appendAiChatMessage({
        id: 'store_ptt_1',
        role: 'user',
        text: 'Halo Aiko',
        source: 'voice_ptt',
      })
    );
    expect(store.getState().aiChat.messages.some((m) => m.id === 'store_ptt_1')).toBe(true);
    store.dispatch(clearSession());
    expect(store.getState().aiChat.messages).toHaveLength(0);
  });
});

