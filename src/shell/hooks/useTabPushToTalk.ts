import { useState, useRef, useCallback, useEffect } from 'react';
import { store, useAppDispatch } from '../../store/store';
import { selectIsEffectiveOffline } from '../../features/network/networkSlice';
import { SpeechRecognitionService, MicMode } from '../../features/ai/services/speechRecognitionService';
import { IncomingVoiceCommand } from '../../features/ai/components/AiVoiceAssistantModal';
import {
  buildConfirmationFeedbackText,
  buildVoiceContextSnapshot,
  executeAiToolCall,
  interpretVoiceAudio,
  interpretVoiceCommand,
  NavigateTabParams,
  resolveSynchronizedVoiceAudio,
  shouldRequestVoiceConfirmation,
  SyncedVoiceAudioResult,
  synthesizeGeminiVoiceReply,
} from '../../features/ai/services/aiCommandExecutor';
import {
  AiChatMessage,
  AiChatNavAction,
  appendAiChatMessage,
  appendAiChatMessages,
  resolveAiChatConfirmation,
} from '../../features/ai/aiChatSlice';
import {
  AiVoiceToolCall,
  ConversationTurn,
  ParsedVoiceIntent,
} from '../../features/ai/services/voiceCommandParser';
import {
  supabase,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
} from '../../features/auth/services/supabaseAuth';
import { GoogleIntegrationService } from '../../features/auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../../features/storage/services/googleDriveSyncOrchestrator';
import { LocalNotificationService } from '../../shared/notifications/notificationService';
import { triggerHaptic } from '../../shared/utils/haptics';

const HOLD_TO_SPEAK_DELAY_MS = 140;
const DOUBLE_TAP_WINDOW_MS = 340;

export interface StatusPillState {
  text: string;
  heardTranscript?: string;
  badge?: string;
  tone: 'info' | 'offline' | 'processing' | 'reply' | 'error';
  pendingConfirmCalls?: AiVoiceToolCall[];
  confirmKind?: 'danger' | 'clarify';
}

/**
 * Manages direct Push-to-Talk voice commands right on the center Tab Bar button
 * (NO popup modal when holding to talk!) plus double-tap Mic <-> Chat mode switching.
 * Chat mode still opens AiVoiceAssistantModal when the user taps the chat icon.
 */
export function useTabPushToTalk(
  isEffectiveOffline: boolean,
  onNavigateTab?: (tab: string, params?: NavigateTabParams) => void
) {
  const dispatch = useAppDispatch();

  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [centerMode, setCenterMode] = useState<'voice' | 'chat'>('voice');
  const [voiceModalInputMode, setVoiceModalInputMode] = useState<'voice' | 'chat'>('chat');
  const [isTabPttListening, setIsTabPttListening] = useState(false);
  const [isTabPttHolding, setIsTabPttHolding] = useState(false);
  const [isTabPttProcessing, setIsTabPttProcessing] = useState(false);
  const [isTabPttSpeaking, setIsTabPttSpeaking] = useState(false);
  const [tabPttSeconds, setTabPttSeconds] = useState(0);
  const [tabPttInterim, setTabPttInterim] = useState('');
  const [tabPttMode, setTabPttMode] = useState<MicMode | null>(null);
  const [incomingVoiceCommand, setIncomingVoiceCommand] = useState<IncomingVoiceCommand | null>(null);
  const [statusPill, setStatusPill] = useState<StatusPillState | null>(null);

  const pttHoldingRef = useRef(false);
  const pttRecordingStartedRef = useRef(false);
  const pttActuallyListeningRef = useRef(false);
  const pttDeliveredResultRef = useRef(false);
  const pttHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pttEmptyResultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAtRef = useRef(0);
  const statusPillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingChatMsgIdRef = useRef<string | null>(null);
  const replySeqRef = useRef(0);

  const getRecentHistory = useCallback((): ConversationTurn[] => {
    return store
      .getState()
      .aiChat.messages.slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));
  }, []);

  const dismissStatusPill = useCallback(() => {
    if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
    setStatusPill(null);
    setIsTabPttSpeaking(false);
    SpeechRecognitionService.stopSpeaking();
  }, []);

  const showStatusPill = useCallback(
    (
      text: string,
      tone: StatusPillState['tone'] = 'info',
      ms = 2600,
      extra?: {
        badge?: string;
        heardTranscript?: string;
        pendingConfirmCalls?: AiVoiceToolCall[];
        confirmKind?: 'danger' | 'clarify';
      }
    ) => {
      setStatusPill({
        text,
        tone,
        badge: extra?.badge,
        heardTranscript: extra?.heardTranscript,
        pendingConfirmCalls: extra?.pendingConfirmCalls,
        confirmKind: extra?.confirmKind,
      });
      if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
      if (ms > 0) {
        statusPillTimerRef.current = setTimeout(() => {
          setStatusPill(null);
        }, ms);
      }
    },
    []
  );

  // Tab bar PTT elapsed seconds counter
  useEffect(() => {
    if (!isTabPttListening) {
      setTabPttSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setTabPttSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isTabPttListening]);

  // If app goes offline while holding PTT, cancel cleanly
  useEffect(() => {
    if (isEffectiveOffline && isTabPttListening) {
      pttHoldingRef.current = false;
      pttRecordingStartedRef.current = false;
      if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
      SpeechRecognitionService.stopListening(true);
      setIsTabPttListening(false);
      setIsTabPttHolding(false);
      setTabPttInterim('');
      setTabPttMode(null);
    }
  }, [isEffectiveOffline, isTabPttListening]);

  // Clean up pending timers on unmount
  useEffect(() => {
    return () => {
      if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
      if (pttEmptyResultTimerRef.current) clearTimeout(pttEmptyResultTimerRef.current);
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
    };
  }, []);

  const triggerBackgroundDriveSync = useCallback(() => {
    const state = store.getState();
    if (selectIsEffectiveOffline(state)) return;
    GoogleIntegrationService.getConnectionStatus()
      .then((conn) => {
        if (conn.isConnected) {
          GoogleDriveSyncOrchestrator.syncNow().catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const playPreparedReplyAudio = useCallback(
    (
      audioBase64: string | undefined,
      mimeType: string | undefined,
      seq: number,
      autoDismissAfterEndMs?: number
    ) => {
      if (!audioBase64 || !store.getState().settings.voiceEnabled) return;
      SpeechRecognitionService.playAudioBase64(audioBase64, mimeType || 'audio/wav', {
        onStart: () => {
          if (seq === replySeqRef.current) {
            setIsTabPttSpeaking(true);
          }
        },
        onEnd: () => {
          if (seq !== replySeqRef.current) return;
          setIsTabPttSpeaking(false);
          if (autoDismissAfterEndMs && autoDismissAfterEndMs > 0) {
            if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
            statusPillTimerRef.current = setTimeout(() => {
              if (seq === replySeqRef.current) {
                setStatusPill(null);
              }
            }, autoDismissAfterEndMs);
          }
        },
      }).catch(() => {
        if (seq === replySeqRef.current) {
          setIsTabPttSpeaking(false);
        }
      });
    },
    []
  );

  const speakAikoReply = useCallback(
    (replyText: string, cachedToken?: string | null) => {
      const state = store.getState();
      if (
        !replyText ||
        !state.settings.voiceEnabled ||
        !isSupabaseConfigured ||
        selectIsEffectiveOffline(state)
      ) {
        return;
      }
      const seq = replySeqRef.current;
      const voicePreset = state.settings.voicePreset || 'Leda';
      const resolveToken = cachedToken
        ? Promise.resolve(cachedToken)
        : supabase.auth.getSession().then(({ data }) => data?.session?.access_token || '');

      resolveToken
        .then(async (token) => {
          if (!token || !store.getState().settings.voiceEnabled || seq !== replySeqRef.current) return;
          const tts = await synthesizeGeminiVoiceReply(replyText, {
            supabaseUrl: SUPABASE_URL,
            supabaseAnonKey: SUPABASE_ANON_KEY,
            accessToken: token,
            voiceName: voicePreset,
          });
          if (
            tts.ok &&
            tts.audioBase64 &&
            store.getState().settings.voiceEnabled &&
            seq === replySeqRef.current
          ) {
            playPreparedReplyAudio(tts.audioBase64, tts.mimeType, seq);
          }
        })
        .catch(() => {});
    },
    [playPreparedReplyAudio]
  );

  const executeAndPresentIntent = useCallback(
    async (
      intent: ParsedVoiceIntent,
      userUtterance: string,
      cachedToken?: string | null
    ) => {
      const seq = ++replySeqRef.current;
      const rawHeard = (intent.transcript || userUtterance || '').trim();
      const heardTranscript =
        rawHeard && rawHeard !== '(Perintah Suara)' ? rawHeard : undefined;
      const nowMs = Date.now();
      const engineLabel = intent.usedCloudAi
        ? `Aiko · ${intent.model || 'gemini-3.8-flash'}`
        : 'Aiko · Lokal';

      const prepareSyncedAudio = async (
        textToSpeak: string
      ): Promise<SyncedVoiceAudioResult> => {
        const state = store.getState();
        const canSpeak =
          Boolean(textToSpeak) &&
          state.settings.voiceEnabled &&
          isSupabaseConfigured &&
          !selectIsEffectiveOffline(state);
        if (!canSpeak) return { usedInlineAudio: false };

        const voicePreset = state.settings.voicePreset || 'Leda';
        return resolveSynchronizedVoiceAudio({
          finalReply: textToSpeak,
          voiceEnabled: true,
          inlineReplyText: intent.replyText,
          inlineAudioBase64: intent.ttsAudioBase64,
          inlineMimeType: intent.ttsMimeType,
          maxSyncWaitMs: 3800,
          fetchTts: async (cleanText) => {
            let token = cachedToken || '';
            if (!token) {
              const { data } = await supabase.auth.getSession();
              token = data?.session?.access_token || '';
            }
            if (!token) return { ok: false };
            return synthesizeGeminiVoiceReply(cleanText, {
              supabaseUrl: SUPABASE_URL,
              supabaseAnonKey: SUPABASE_ANON_KEY,
              accessToken: token,
              voiceName: voicePreset,
            });
          },
        });
      };

      // If the command was unclear/ambiguous, pause and ask the user to verify before executing!
      if (shouldRequestVoiceConfirmation(intent, userUtterance)) {
        const pendingCalls = intent.toolCalls;
        const feedbackText = buildConfirmationFeedbackText(intent, pendingCalls);
        const syncedAudio = await prepareSyncedAudio(feedbackText);
        if (seq !== replySeqRef.current) return;

        const assistantMsgId = `ptt_a_${nowMs}`;
        pendingChatMsgIdRef.current = pendingCalls.length > 0 ? assistantMsgId : null;

        const chatEntries: AiChatMessage[] = [];
        if (heardTranscript) {
          chatEntries.push({
            id: `ptt_u_${nowMs}`,
            role: 'user',
            text: heardTranscript,
            source: 'voice_ptt',
          });
        }
        chatEntries.push({
          id: assistantMsgId,
          role: 'assistant',
          text: feedbackText,
          source: 'voice_ptt',
          badges: [pendingCalls.length > 0 ? 'Pastikan Perintah' : 'Perlu Klarifikasi'],
          engineLabel,
          pendingConfirmation: pendingCalls.length > 0 ? pendingCalls : undefined,
          confirmationKind: pendingCalls.length > 0 ? 'clarify' : undefined,
        });
        dispatch(appendAiChatMessages(chatEntries));

        triggerHaptic('medium');

        const hasAudio = Boolean(syncedAudio.audioBase64);
        if (pendingCalls.length > 0) {
          showStatusPill(feedbackText, 'reply', 0, {
            badge: 'Pastikan Perintah',
            heardTranscript,
            pendingConfirmCalls: pendingCalls,
            confirmKind: 'clarify',
          });
          playPreparedReplyAudio(syncedAudio.audioBase64, syncedAudio.mimeType, seq);
        } else {
          showStatusPill(feedbackText, 'info', hasAudio ? 0 : 7000, {
            badge: 'Perlu Klarifikasi',
            heardTranscript,
          });
          playPreparedReplyAudio(syncedAudio.audioBase64, syncedAudio.mimeType, seq, 2500);
        }
        return;
      }

      const highRiskCalls = intent.toolCalls.filter((c) => c.riskLevel === 'high');
      const safeCalls = intent.toolCalls.filter((c) => c.riskLevel !== 'high');

      const badges: string[] = [];
      const summaries: string[] = [];
      let hadConflict = false;
      let hadFailure = false;
      let navAction: AiChatNavAction | undefined;

      for (const call of safeCalls) {
        const outcome = executeAiToolCall(call, {
          dispatch,
          getState: store.getState,
          onNavigateTab,
          onScheduleTaskNotification: (taskId, title, deadlineISO) => {
            LocalNotificationService.scheduleTaskDeadlineReminder(taskId, title, deadlineISO);
          },
          onBackgroundDriveSync: triggerBackgroundDriveSync,
        });
        if (outcome.badge) badges.push(outcome.badge);
        if (outcome.summary) summaries.push(outcome.summary);
        if (outcome.hasConflict) hadConflict = true;
        if (!outcome.ok) hadFailure = true;
        if (outcome.navigatedTab) {
          navAction = {
            tab: outcome.navigatedTab,
            params: outcome.navigatedParams,
            label:
              outcome.navigatedTab === 'Belajar'
                ? 'Buka di Menu Belajar'
                : `Buka ${outcome.navigatedTab}`,
          };
        }
      }

      const hasDataQuery = safeCalls.some(
        (c) => c.tool === 'query_summary' || c.tool === 'search_books'
      );
      const finalReply =
        intent.usedCloudAi && intent.replyText && !hasDataQuery && !hadConflict && !hadFailure
          ? intent.replyText
          : summaries.length > 0
            ? summaries.join(' · ')
            : intent.replyText;

      // Resolve audio BEFORE revealing the reply bubble so suara & respon start in exact lockstep (0ms gap!)
      const syncedAudio = await prepareSyncedAudio(finalReply);
      if (seq !== replySeqRef.current) return;

      const assistantMsgId = `ptt_a_${nowMs}`;
      pendingChatMsgIdRef.current = highRiskCalls.length > 0 ? assistantMsgId : null;

      const chatEntries: AiChatMessage[] = [
        {
          id: `ptt_u_${nowMs}`,
          role: 'user',
          text: heardTranscript || userUtterance || '(Perintah Suara)',
          source: 'voice_ptt',
        },
        {
          id: assistantMsgId,
          role: 'assistant',
          text: finalReply,
          source: 'voice_ptt',
          badges: badges.length > 0 ? badges : undefined,
          engineLabel,
          pendingConfirmation: highRiskCalls.length > 0 ? highRiskCalls : undefined,
          confirmationKind: highRiskCalls.length > 0 ? 'danger' : undefined,
          navAction,
        },
      ];
      dispatch(appendAiChatMessages(chatEntries));

      triggerHaptic(hadFailure ? 'warning' : 'success');

      const hasAudio = Boolean(syncedAudio.audioBase64);
      if (highRiskCalls.length > 0) {
        const labels = highRiskCalls.map((c) => c.label || c.tool).join(', ');
        showStatusPill(
          `${finalReply || 'Konfirmasi aksi:'} (${labels})`,
          'reply',
          0,
          {
            badge: 'Konfirmasi Hapus',
            heardTranscript,
            pendingConfirmCalls: highRiskCalls,
            confirmKind: 'danger',
          }
        );
        playPreparedReplyAudio(syncedAudio.audioBase64, syncedAudio.mimeType, seq);
      } else {
        showStatusPill(finalReply, hadFailure ? 'error' : 'reply', hasAudio ? 0 : 5200, {
          badge: hadFailure ? 'Perlu Cek' : badges[0],
          heardTranscript,
        });
        playPreparedReplyAudio(syncedAudio.audioBase64, syncedAudio.mimeType, seq, 2200);
      }
    },
    [
      dispatch,
      onNavigateTab,
      triggerBackgroundDriveSync,
      showStatusPill,
      playPreparedReplyAudio,
    ]
  );

  const confirmPendingHighRiskCalls = useCallback(() => {
    const pending = statusPill?.pendingConfirmCalls;
    if (!pending || pending.length === 0) return;
    const summaries: string[] = [];
    const badges: string[] = [];
    let hadFailure = false;
    for (const call of pending) {
      const outcome = executeAiToolCall(call, {
        dispatch,
        getState: store.getState,
        onNavigateTab,
        onScheduleTaskNotification: (taskId, title, deadlineISO) => {
          LocalNotificationService.scheduleTaskDeadlineReminder(taskId, title, deadlineISO);
        },
        onBackgroundDriveSync: triggerBackgroundDriveSync,
      });
      if (outcome.badge) badges.push(outcome.badge);
      if (outcome.summary) summaries.push(outcome.summary);
      if (!outcome.ok) hadFailure = true;
    }
    triggerHaptic(hadFailure ? 'warning' : 'success');
    const doneText = summaries.join(' · ') || 'Perintah berhasil dijalankan.';
    if (pendingChatMsgIdRef.current) {
      dispatch(
        resolveAiChatConfirmation({
          id: pendingChatMsgIdRef.current,
          status: 'confirmed',
        })
      );
      pendingChatMsgIdRef.current = null;
    }
    dispatch(
      appendAiChatMessage({
        id: `ptt_c_${Date.now()}`,
        role: 'assistant',
        text: doneText,
        source: 'voice_ptt',
        badges: badges.length > 0 ? badges : ['Selesai'],
      })
    );
    showStatusPill(doneText, hadFailure ? 'error' : 'reply', 4000, {
      badge: hadFailure ? 'Perlu Cek' : badges[0] || 'Selesai',
    });
    speakAikoReply(doneText);
  }, [statusPill, dispatch, onNavigateTab, triggerBackgroundDriveSync, showStatusPill, speakAikoReply]);

  const processHeadlessTranscript = useCallback(
    async (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) {
        showStatusPill('Suaramu belum terdengar jelas, tahan mic & coba lagi ya.', 'info', 2600);
        return;
      }
      setIsTabPttProcessing(true);
      showStatusPill('Aiko sedang berpikir…', 'processing', 0, {
        badge: 'Mikir…',
        heardTranscript: cleaned,
      });

      try {
        const currentState = store.getState();
        const snapshot = buildVoiceContextSnapshot(currentState);
        const wantVoice = currentState.settings.voiceEnabled;
        const voiceName = currentState.settings.voicePreset || 'Leda';
        let accessToken = '';
        let cloudOptions:
          | {
              supabaseUrl: string;
              supabaseAnonKey: string;
              accessToken: string;
              conversationHistory?: ConversationTurn[];
              includeTts?: boolean;
              voiceName?: string;
            }
          | undefined;

        if (isSupabaseConfigured && !selectIsEffectiveOffline(currentState)) {
          const { data } = await supabase.auth.getSession();
          accessToken = data?.session?.access_token || '';
          if (accessToken) {
            cloudOptions = {
              supabaseUrl: SUPABASE_URL,
              supabaseAnonKey: SUPABASE_ANON_KEY,
              accessToken,
              conversationHistory: getRecentHistory(),
              includeTts: wantVoice,
              voiceName,
            };
          }
        }

        const intent = await interpretVoiceCommand(cleaned, snapshot, cloudOptions);
        await executeAndPresentIntent(intent, cleaned, accessToken);
      } catch {
        showStatusPill('Gagal memproses perintah suara. Coba lagi sebentar ya.', 'error', 3200);
      } finally {
        setIsTabPttProcessing(false);
      }
    },
    [showStatusPill, executeAndPresentIntent, getRecentHistory]
  );

  const processHeadlessAudio = useCallback(
    async (audioBase64: string, mimeType: string) => {
      if (!audioBase64) {
        showStatusPill('Rekaman terlalu singkat, tahan sedikit lebih lama ya.', 'info', 2600);
        return;
      }
      setIsTabPttProcessing(true);
      showStatusPill('Aiko sedang berpikir…', 'processing', 0, {
        badge: 'Mikir…',
      });

      try {
        const currentState = store.getState();
        const snapshot = buildVoiceContextSnapshot(currentState);
        const wantVoice = currentState.settings.voiceEnabled;
        const voiceName = currentState.settings.voicePreset || 'Leda';
        let accessToken = '';
        if (isSupabaseConfigured && !selectIsEffectiveOffline(currentState)) {
          const { data } = await supabase.auth.getSession();
          accessToken = data?.session?.access_token || '';
        }

        const audioRes = await interpretVoiceAudio(audioBase64, mimeType, snapshot, {
          supabaseUrl: SUPABASE_URL,
          supabaseAnonKey: SUPABASE_ANON_KEY,
          accessToken,
          conversationHistory: getRecentHistory(),
          includeTts: wantVoice,
          voiceName,
        });
        if (!audioRes.ok || !audioRes.intent) {
          showStatusPill(
            audioRes.error || 'Suara tidak dapat diproses. Coba tahan mic dan bicara lagi ya.',
            'error',
            3600
          );
          return;
        }
        await executeAndPresentIntent(
          audioRes.intent,
          audioRes.intent.transcript || '',
          accessToken
        );
      } catch {
        showStatusPill('Gagal mengirim audio ke Aiko. Coba lagi sebentar ya.', 'error', 3200);
      } finally {
        setIsTabPttProcessing(false);
      }
    },
    [showStatusPill, executeAndPresentIntent, getRecentHistory]
  );

  const handleOpenAikoModal = useCallback((mode: 'voice' | 'chat' = 'chat') => {
    setVoiceModalInputMode(mode);
    setIsVoiceModalVisible(true);
  }, []);

  const handleOfflineMicPress = useCallback(() => {
    const reason = store.getState().network.manualOfflineMode
      ? 'Mode Offline aktif — matikan di Profil › Pengaturan untuk memakai Aiko.'
      : 'Tidak ada internet — perintah AI Aiko nonaktif saat offline.';
    showStatusPill(reason, 'offline', 3000);
  }, [showStatusPill]);

  const startTabPttRecording = useCallback(async () => {
    if (!pttHoldingRef.current || selectIsEffectiveOffline(store.getState())) return;
    pttRecordingStartedRef.current = true;
    pttActuallyListeningRef.current = false;
    pttDeliveredResultRef.current = false;
    if (pttEmptyResultTimerRef.current) {
      clearTimeout(pttEmptyResultTimerRef.current);
      pttEmptyResultTimerRef.current = null;
    }
    replySeqRef.current++;
    setIsTabPttHolding(true);
    setIsTabPttSpeaking(false);
    SpeechRecognitionService.stopSpeaking();
    setTabPttInterim('');
    showStatusPill('Menyiapkan mikrofon…', 'processing', 0);
    triggerHaptic('medium');

    const res = await SpeechRecognitionService.startListening(
      {
        onStart: (mode) => {
          if (!pttHoldingRef.current) {
            pttActuallyListeningRef.current = false;
            setIsTabPttHolding(false);
            dismissStatusPill();
            SpeechRecognitionService.stopListening(true);
            return;
          }
          pttActuallyListeningRef.current = true;
          dismissStatusPill();
          setIsTabPttListening(true);
          setTabPttMode(mode);
        },
        onInterimResult: (partial) => setTabPttInterim(partial),
        onFinalResult: (finalText) => {
          pttDeliveredResultRef.current = true;
          if (pttEmptyResultTimerRef.current) {
            clearTimeout(pttEmptyResultTimerRef.current);
            pttEmptyResultTimerRef.current = null;
          }
          setIsTabPttHolding(false);
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          processHeadlessTranscript(finalText);
        },
        onAudioRecorded: (audioBase64, mimeType) => {
          pttDeliveredResultRef.current = true;
          if (pttEmptyResultTimerRef.current) {
            clearTimeout(pttEmptyResultTimerRef.current);
            pttEmptyResultTimerRef.current = null;
          }
          setIsTabPttHolding(false);
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          processHeadlessAudio(audioBase64, mimeType);
        },
        onEnd: () => {
          setIsTabPttHolding(false);
          setIsTabPttListening(false);
          setTabPttMode(null);
        },
        onError: (msg) => {
          pttDeliveredResultRef.current = true;
          if (pttEmptyResultTimerRef.current) {
            clearTimeout(pttEmptyResultTimerRef.current);
            pttEmptyResultTimerRef.current = null;
          }
          setIsTabPttHolding(false);
          setIsTabPttListening(false);
          setIsTabPttProcessing(false);
          setTabPttMode(null);
          setTabPttInterim('');
          showStatusPill(msg, 'error', 3200);
        },
      },
      { pushToTalk: true }
    );

    if (!res.started) {
      pttHoldingRef.current = false;
      pttRecordingStartedRef.current = false;
      pttActuallyListeningRef.current = false;
      setIsTabPttHolding(false);
      setIsTabPttListening(false);
      setTabPttMode(null);
      if (res.fallbackReason) {
        showStatusPill(res.fallbackReason, 'error', 3400);
      } else {
        dismissStatusPill();
      }
    }
  }, [dismissStatusPill, processHeadlessTranscript, processHeadlessAudio, showStatusPill]);

  const handleTabPttPressIn = useCallback(() => {
    if (selectIsEffectiveOffline(store.getState()) || pttHoldingRef.current || isTabPttProcessing) {
      return;
    }
    pttHoldingRef.current = true;
    pttRecordingStartedRef.current = false;
    if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
    pttHoldTimerRef.current = setTimeout(() => {
      if (pttHoldingRef.current) {
        startTabPttRecording();
      }
    }, HOLD_TO_SPEAK_DELAY_MS);
  }, [startTabPttRecording, isTabPttProcessing]);

  const handleTabPttPressOut = useCallback(async () => {
    if (!pttHoldingRef.current) return;
    pttHoldingRef.current = false;
    if (pttHoldTimerRef.current) {
      clearTimeout(pttHoldTimerRef.current);
      pttHoldTimerRef.current = null;
    }

    // Direct Push-to-Talk: stop recording & process inline WITHOUT opening any popup modal!
    if (pttRecordingStartedRef.current) {
      const wasListening = pttActuallyListeningRef.current;
      pttRecordingStartedRef.current = false;
      pttActuallyListeningRef.current = false;
      if (!wasListening) {
        setIsTabPttHolding(false);
        setIsTabPttListening(false);
        setTabPttMode(null);
        await SpeechRecognitionService.stopListening(true);
        showStatusPill('Tahan sebentar sampai muncul "Mendengarkan" lalu bicara ya.', 'info', 2600);
      } else {
        // Transition seamlessly from Listening -> Thinking right as user releases the mic!
        setIsTabPttProcessing(true);
        showStatusPill('Aiko sedang berpikir…', 'processing', 0, { badge: 'Mikir…' });
        setIsTabPttHolding(false);
        setIsTabPttListening(false);
        setTabPttMode(null);
        await SpeechRecognitionService.stopListening(false);
        if (pttEmptyResultTimerRef.current) clearTimeout(pttEmptyResultTimerRef.current);
        pttEmptyResultTimerRef.current = setTimeout(() => {
          pttEmptyResultTimerRef.current = null;
          if (!pttDeliveredResultRef.current) {
            setIsTabPttProcessing(false);
            showStatusPill('Suaramu belum terdengar jelas, tahan mic & coba lagi ya.', 'info', 2600);
          }
        }, 700);
      }
      return;
    }

    // Quick tap in Voice mode: Double-Tap switches Mic -> Chat; Single-Tap shows subtle hint
    const now = Date.now();
    if (now - lastTapAtRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapAtRef.current = 0;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      triggerHaptic('medium');
      setCenterMode('chat');
      showStatusPill('Mode Chat AI aktif · Ketuk ikon chat untuk mengetik', 'info', 2500);
      return;
    }

    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      showStatusPill('Tahan mikrofon untuk langsung bicara · Ketuk 2× untuk chat', 'info', 2300);
    }, DOUBLE_TAP_WINDOW_MS);
  }, [showStatusPill]);

  const handleChatButtonPress = useCallback(() => {
    if (selectIsEffectiveOffline(store.getState())) {
      handleOfflineMicPress();
      return;
    }
    const now = Date.now();
    if (now - lastTapAtRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapAtRef.current = 0;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      triggerHaptic('medium');
      setCenterMode('voice');
      showStatusPill('Mode Suara aktif · Tahan mikrofon untuk langsung bicara', 'info', 2400);
      return;
    }

    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      triggerHaptic('light');
      setVoiceModalInputMode('chat');
      setIsVoiceModalVisible(true);
    }, DOUBLE_TAP_WINDOW_MS);
  }, [handleOfflineMicPress, showStatusPill]);

  const handleSwitchInputMode = useCallback((nextMode: 'voice' | 'chat') => {
    setVoiceModalInputMode(nextMode);
    setCenterMode(nextMode);
  }, []);

  return {
    isVoiceModalVisible,
    closeVoiceModal: () => setIsVoiceModalVisible(false),
    centerMode,
    voiceModalInputMode,
    isTabPttListening,
    isTabPttHolding,
    isTabPttProcessing,
    isTabPttSpeaking,
    tabPttSeconds,
    tabPttInterim,
    tabPttMode,
    incomingVoiceCommand,
    consumeIncomingCommand: () => setIncomingVoiceCommand(null),
    statusPill,
    dismissStatusPill,
    confirmPendingHighRiskCalls,
    handleOpenAikoModal,
    handleOfflineMicPress,
    handleTabPttPressIn,
    handleTabPttPressOut,
    handleChatButtonPress,
    handleSwitchInputMode,
  };
}
