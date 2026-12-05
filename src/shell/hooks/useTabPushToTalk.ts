import { useState, useRef, useCallback, useEffect } from 'react';
import { store, useAppDispatch } from '../../store/store';
import { selectIsEffectiveOffline } from '../../features/network/networkSlice';
import { SpeechRecognitionService, MicMode } from '../../features/ai/services/speechRecognitionService';
import { IncomingVoiceCommand } from '../../features/ai/components/AiVoiceAssistantModal';
import {
  buildVoiceContextSnapshot,
  executeAiToolCall,
  interpretVoiceAudio,
  interpretVoiceCommand,
  synthesizeGeminiVoiceReply,
} from '../../features/ai/services/aiCommandExecutor';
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
  badge?: string;
  tone: 'info' | 'offline' | 'processing' | 'reply' | 'error';
  pendingConfirmCalls?: AiVoiceToolCall[];
}

/**
 * Manages direct Push-to-Talk voice commands right on the center Tab Bar button
 * (NO popup modal when holding to talk!) plus double-tap Mic <-> Chat mode switching.
 * Chat mode still opens AiVoiceAssistantModal when the user taps the chat icon.
 */
export function useTabPushToTalk(
  isEffectiveOffline: boolean,
  onNavigateTab?: (tab: string) => void
) {
  const dispatch = useAppDispatch();

  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [centerMode, setCenterMode] = useState<'voice' | 'chat'>('voice');
  const [voiceModalInputMode, setVoiceModalInputMode] = useState<'voice' | 'chat'>('chat');
  const [isTabPttListening, setIsTabPttListening] = useState(false);
  const [isTabPttProcessing, setIsTabPttProcessing] = useState(false);
  const [tabPttSeconds, setTabPttSeconds] = useState(0);
  const [tabPttInterim, setTabPttInterim] = useState('');
  const [tabPttMode, setTabPttMode] = useState<MicMode | null>(null);
  const [incomingVoiceCommand, setIncomingVoiceCommand] = useState<IncomingVoiceCommand | null>(null);
  const [statusPill, setStatusPill] = useState<StatusPillState | null>(null);

  const pttHoldingRef = useRef(false);
  const pttRecordingStartedRef = useRef(false);
  const pttHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAtRef = useRef(0);
  const statusPillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const historyRef = useRef<ConversationTurn[]>([]);

  const dismissStatusPill = useCallback(() => {
    if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
    setStatusPill(null);
  }, []);

  const showStatusPill = useCallback(
    (
      text: string,
      tone: StatusPillState['tone'] = 'info',
      ms = 2600,
      extra?: { badge?: string; pendingConfirmCalls?: AiVoiceToolCall[] }
    ) => {
      setStatusPill({
        text,
        tone,
        badge: extra?.badge,
        pendingConfirmCalls: extra?.pendingConfirmCalls,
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
      setTabPttInterim('');
      setTabPttMode(null);
    }
  }, [isEffectiveOffline, isTabPttListening]);

  // Clean up pending timers on unmount
  useEffect(() => {
    return () => {
      if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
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

  const speakAikoReply = useCallback((replyText: string) => {
    if (!replyText || !isSupabaseConfigured || selectIsEffectiveOffline(store.getState())) return;
    const voicePreset = store.getState().settings.voicePreset || 'Leda';
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        const token = data?.session?.access_token;
        if (!token) return;
        const tts = await synthesizeGeminiVoiceReply(replyText, {
          supabaseUrl: SUPABASE_URL,
          supabaseAnonKey: SUPABASE_ANON_KEY,
          accessToken: token,
          voiceName: voicePreset,
        });
        if (tts.ok && tts.audioBase64) {
          await SpeechRecognitionService.playAudioBase64(tts.audioBase64, tts.mimeType);
        }
      })
      .catch(() => {});
  }, []);

  const executeAndPresentIntent = useCallback(
    (intent: ParsedVoiceIntent, userUtterance: string) => {
      const highRiskCalls = intent.toolCalls.filter((c) => c.riskLevel === 'high');
      const safeCalls = intent.toolCalls.filter((c) => c.riskLevel !== 'high');

      const badges: string[] = [];
      const summaries: string[] = [];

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
      }

      const hasDataQuery = safeCalls.some((c) => c.tool === 'query_summary');
      const finalReply =
        intent.usedCloudAi && intent.replyText && !hasDataQuery
          ? intent.replyText
          : summaries.length > 0
            ? summaries.join(' · ')
            : intent.replyText;

      historyRef.current = [
        ...historyRef.current.slice(-4),
        { role: 'user', text: userUtterance },
        { role: 'assistant', text: finalReply },
      ];

      triggerHaptic('success');

      if (highRiskCalls.length > 0) {
        const labels = highRiskCalls.map((c) => c.label || c.tool).join(', ');
        showStatusPill(
          `${finalReply || 'Konfirmasi aksi:'} (${labels})`,
          'reply',
          0,
          { badge: 'Konfirmasi', pendingConfirmCalls: highRiskCalls }
        );
      } else {
        showStatusPill(finalReply, 'reply', 4600, {
          badge: badges[0],
        });
      }

      speakAikoReply(finalReply);
    },
    [dispatch, onNavigateTab, triggerBackgroundDriveSync, showStatusPill, speakAikoReply]
  );

  const confirmPendingHighRiskCalls = useCallback(() => {
    const pending = statusPill?.pendingConfirmCalls;
    if (!pending || pending.length === 0) return;
    const summaries: string[] = [];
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
      if (outcome.summary) summaries.push(outcome.summary);
    }
    triggerHaptic('success');
    const doneText = summaries.join(' · ') || 'Perintah berhasil dijalankan.';
    showStatusPill(doneText, 'reply', 3200, { badge: 'Selesai' });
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
      showStatusPill(`"${cleaned}"`, 'processing', 0);

      try {
        const snapshot = buildVoiceContextSnapshot(store.getState());
        let cloudOptions:
          | {
              supabaseUrl: string;
              supabaseAnonKey: string;
              accessToken: string;
              conversationHistory?: ConversationTurn[];
            }
          | undefined;

        if (isSupabaseConfigured && !selectIsEffectiveOffline(store.getState())) {
          const { data } = await supabase.auth.getSession();
          const token = data?.session?.access_token;
          if (token) {
            cloudOptions = {
              supabaseUrl: SUPABASE_URL,
              supabaseAnonKey: SUPABASE_ANON_KEY,
              accessToken: token,
              conversationHistory: historyRef.current,
            };
          }
        }

        const intent = await interpretVoiceCommand(cleaned, snapshot, cloudOptions);
        executeAndPresentIntent(intent, cleaned);
      } catch {
        showStatusPill('Gagal memproses perintah suara. Coba lagi sebentar ya.', 'error', 3200);
      } finally {
        setIsTabPttProcessing(false);
      }
    },
    [showStatusPill, executeAndPresentIntent]
  );

  const processHeadlessAudio = useCallback(
    async (audioBase64: string, mimeType: string) => {
      if (!audioBase64) {
        showStatusPill('Rekaman terlalu singkat, tahan sedikit lebih lama ya.', 'info', 2600);
        return;
      }
      setIsTabPttProcessing(true);
      showStatusPill('Aiko mendengarkan suaramu…', 'processing', 0);

      try {
        const snapshot = buildVoiceContextSnapshot(store.getState());
        let accessToken = '';
        if (isSupabaseConfigured && !selectIsEffectiveOffline(store.getState())) {
          const { data } = await supabase.auth.getSession();
          accessToken = data?.session?.access_token || '';
        }

        const audioRes = await interpretVoiceAudio(audioBase64, mimeType, snapshot, {
          supabaseUrl: SUPABASE_URL,
          supabaseAnonKey: SUPABASE_ANON_KEY,
          accessToken,
          conversationHistory: historyRef.current,
        });
        if (!audioRes.ok || !audioRes.intent) {
          showStatusPill(
            audioRes.error || 'Suara tidak dapat diproses. Coba tahan mic dan bicara lagi ya.',
            'error',
            3600
          );
          return;
        }
        executeAndPresentIntent(
          audioRes.intent,
          audioRes.intent.transcript || '(Perintah Suara)'
        );
      } catch {
        showStatusPill('Gagal mengirim audio ke Aiko. Coba lagi sebentar ya.', 'error', 3200);
      } finally {
        setIsTabPttProcessing(false);
      }
    },
    [showStatusPill, executeAndPresentIntent]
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
    SpeechRecognitionService.stopSpeaking();
    setTabPttInterim('');
    dismissStatusPill();
    triggerHaptic('medium');

    const res = await SpeechRecognitionService.startListening(
      {
        onStart: (mode) => {
          if (!pttHoldingRef.current) {
            SpeechRecognitionService.stopListening(true);
            return;
          }
          setIsTabPttListening(true);
          setTabPttMode(mode);
        },
        onInterimResult: (partial) => setTabPttInterim(partial),
        onFinalResult: (finalText) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          processHeadlessTranscript(finalText);
        },
        onAudioRecorded: (audioBase64, mimeType) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          processHeadlessAudio(audioBase64, mimeType);
        },
        onEnd: () => {
          setIsTabPttListening(false);
          setTabPttMode(null);
        },
        onError: (msg) => {
          setIsTabPttListening(false);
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
      setIsTabPttListening(false);
      setTabPttMode(null);
      if (res.fallbackReason) {
        showStatusPill(res.fallbackReason, 'error', 3400);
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
      pttRecordingStartedRef.current = false;
      await SpeechRecognitionService.stopListening(false);
      setIsTabPttListening(false);
      setTabPttMode(null);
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
    isTabPttProcessing,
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
