import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import {
  Mic,
  MicOff,
  MessageCircle,
  Send,
  X,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  WifiOff,
  BookOpen,
} from 'lucide-react-native';
import { store, useAppDispatch, useAppSelector } from '../../../store/store';
import { useAppTheme } from '../../../shared/theme/appTheme';
import {
  supabase,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
} from '../../auth/services/supabaseAuth';
import { GoogleIntegrationService } from '../../auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../../storage/services/googleDriveSyncOrchestrator';
import { LocalNotificationService } from '../../../shared/notifications/notificationService';
import { triggerHaptic } from '../../../shared/utils/haptics';
import {
  selectIsEffectiveOffline,
  selectOfflineReason,
} from '../../network/networkSlice';
import { toggleVoiceEnabled } from '../../settings/settingsSlice';
import { AikoLiveAvatar } from '../../mascot/components/AikoLiveAvatar';
import { AikoMood } from '../../mascot/services/aikoBrain';
import {
  AiVoiceToolCall,
  ConversationTurn,
  ParsedVoiceIntent,
} from '../services/voiceCommandParser';
import {
  buildConfirmationFeedbackText,
  buildVoiceContextSnapshot,
  executeAiToolCall,
  interpretVoiceCommand,
  interpretVoiceAudio,
  NavigateTabParams,
  resolveSynchronizedVoiceAudio,
  shouldRequestVoiceConfirmation,
  SyncedVoiceAudioResult,
  synthesizeGeminiVoiceReply,
} from '../services/aiCommandExecutor';
import {
  AiChatMessage,
  AiChatNavAction,
  appendAiChatMessage,
  resolveAiChatConfirmation,
} from '../aiChatSlice';
import { SpeechRecognitionService, MicMode } from '../services/speechRecognitionService';

export interface IncomingVoiceCommand {
  id: string;
  type: 'audio' | 'transcript' | 'hint';
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  hintMessage?: string;
}

interface AiVoiceAssistantModalProps {
  visible: boolean;
  inputMode?: 'voice' | 'chat';
  onSwitchInputMode?: (mode: 'voice' | 'chat') => void;
  onClose: () => void;
  onNavigateTab?: (tab: string, params?: NavigateTabParams) => void;
  incomingCommand?: IncomingVoiceCommand | null;
  onConsumeIncomingCommand?: () => void;
}

const VOICE_EXAMPLES = [
  'Jadwal hari ini apa saja?',
  'Carikan buku matematika',
  'Tambah tugas PR Fisika deadline besok',
  'Mulai fokus 25 menit',
];

const CHAT_QUICK_PROMPTS = [
  'Carikan buku matematika',
  'Jadwal hari ini apa?',
  'Tambah tugas Kimia',
  'Mulai fokus 25 menit',
];

const MIN_PTT_HOLD_MS = 300;

export const AiVoiceAssistantModal: React.FC<AiVoiceAssistantModalProps> = ({
  visible,
  inputMode = 'voice',
  onSwitchInputMode,
  onClose,
  onNavigateTab,
  incomingCommand,
  onConsumeIncomingCommand,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const offlineReason = useAppSelector(selectOfflineReason);
  const voicePreset = useAppSelector((state) => state.settings.voicePreset);
  const voiceReplyEnabled = useAppSelector((state) => state.settings.voiceEnabled);

  const messages = useAppSelector((state) => state.aiChat.messages);
  const [chatText, setChatText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [activeMicMode, setActiveMicMode] = useState<MicMode | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [aikoMood, setAikoMood] = useState<AikoMood>('happy');
  const [micHint, setMicHint] = useState<string | null>(null);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const messagesRef = useRef<AiChatMessage[]>([]);
  const pttPressStartRef = useRef<number>(0);
  const pttHoldingRef = useRef<boolean>(false);
  const lastConsumedCommandIdRef = useRef<string | null>(null);
  const modalReplySeqRef = useRef(0);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (visible && messages.length > 0) {
      const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
      return () => clearTimeout(timer);
    }
  }, [visible, messages.length]);

  // Recording elapsed seconds timer
  useEffect(() => {
    if (!isListening) {
      setRecordingSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isListening]);

  // Clean up speech when modal closes
  useEffect(() => {
    if (!visible) {
      modalReplySeqRef.current++;
      pttHoldingRef.current = false;
      SpeechRecognitionService.stopListening(true);
      SpeechRecognitionService.stopSpeaking();
      setIsListening(false);
      setIsSpeaking(false);
      setActiveMicMode(null);
      setInterimText('');
      setMicHint(null);
    }
  }, [visible]);

  const buildRecentHistory = useCallback((): ConversationTurn[] => {
    return messagesRef.current.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));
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

  const applyParsedIntent = useCallback(
    async (intent: ParsedVoiceIntent, cachedToken?: string | null) => {
      const seq = ++modalReplySeqRef.current;

      const prepareSyncedAudio = async (
        textToSpeak: string
      ): Promise<SyncedVoiceAudioResult> => {
        if (
          !voiceReplyEnabled ||
          !textToSpeak ||
          !isSupabaseConfigured ||
          selectIsEffectiveOffline(store.getState())
        ) {
          return { usedInlineAudio: false };
        }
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
              voiceName: voicePreset || 'Leda',
            });
          },
        });
      };

      const startSyncedPlayback = (audioBase64?: string, mimeType?: string) => {
        if (!audioBase64 || !voiceReplyEnabled || seq !== modalReplySeqRef.current) return;
        SpeechRecognitionService.playAudioBase64(audioBase64, mimeType || 'audio/wav', {
          onStart: () => {
            if (seq === modalReplySeqRef.current) setIsSpeaking(true);
          },
          onEnd: () => {
            if (seq === modalReplySeqRef.current) setIsSpeaking(false);
          },
        }).catch(() => {
          if (seq === modalReplySeqRef.current) setIsSpeaking(false);
        });
      };

      // If the command was unclear/ambiguous, pause & ask for confirmation before running actions
      if (shouldRequestVoiceConfirmation(intent)) {
        const pendingCalls = intent.toolCalls;
        const feedbackText = buildConfirmationFeedbackText(intent, pendingCalls);
        const syncedAudio = await prepareSyncedAudio(feedbackText);
        if (seq !== modalReplySeqRef.current) return;

        const assistantMsg: AiChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: feedbackText,
          source: inputMode === 'chat' ? 'chat' : 'voice_modal',
          badges: [pendingCalls.length > 0 ? 'Pastikan Perintah' : 'Perlu Klarifikasi'],
          engineLabel: intent.usedCloudAi ? `Aiko · ${intent.model || 'gemini-3.8-flash'}` : 'Aiko · Lokal',
          pendingConfirmation: pendingCalls.length > 0 ? pendingCalls : undefined,
          confirmationKind: pendingCalls.length > 0 ? 'clarify' : undefined,
        };
        dispatch(appendAiChatMessage(assistantMsg));
        setAikoMood('surprised');
        triggerHaptic('medium');
        startSyncedPlayback(syncedAudio.audioBase64, syncedAudio.mimeType);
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
          onNavigateTab: (tab, params) => {
            onNavigateTab?.(tab, params);
          },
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
            ? summaries.join('\n\n')
            : intent.replyText;

      // Resolve audio BEFORE revealing the bubble so suara & respon appear simultaneously!
      const syncedAudio = await prepareSyncedAudio(finalReply);
      if (seq !== modalReplySeqRef.current) return;

      const assistantMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: finalReply,
        source: inputMode === 'chat' ? 'chat' : 'voice_modal',
        badges: badges.length > 0 ? badges : undefined,
        engineLabel: intent.usedCloudAi ? `Aiko · ${intent.model || 'gemini-3.8-flash'}` : 'Aiko · Lokal',
        pendingConfirmation: highRiskCalls.length > 0 ? highRiskCalls : undefined,
        confirmationKind: highRiskCalls.length > 0 ? 'danger' : undefined,
        navAction,
      };

      dispatch(appendAiChatMessage(assistantMsg));
      setAikoMood(hadFailure ? 'sad' : hadConflict ? 'surprised' : safeCalls.length > 0 ? 'sparkle' : 'happy');
      triggerHaptic(hadFailure ? 'warning' : 'success');

      // Speak reply in lockstep with text arrival + live lip-sync
      startSyncedPlayback(syncedAudio.audioBase64, syncedAudio.mimeType);
    },
    [dispatch, inputMode, onNavigateTab, triggerBackgroundDriveSync, voiceReplyEnabled, voicePreset]
  );

  const runCommand = useCallback(
    async (rawCommand: string) => {
      const command = rawCommand.trim();
      if (!command || isProcessing || selectIsEffectiveOffline(store.getState())) return;

      const history = buildRecentHistory();
      setIsListening(false);
      setActiveMicMode(null);
      setInterimText('');
      setMicHint(null);
      setIsProcessing(true);

      const userMsgId = `u_${Date.now()}`;
      dispatch(
        appendAiChatMessage({
          id: userMsgId,
          role: 'user',
          text: command,
          source: inputMode === 'chat' ? 'chat' : 'voice_modal',
        })
      );
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);

      try {
        const snapshot = buildVoiceContextSnapshot(store.getState());

        let accessToken: string | null = null;
        if (isSupabaseConfigured) {
          try {
            const { data } = await supabase.auth.getSession();
            accessToken = data?.session?.access_token || null;
          } catch {}
        }

        const intent = await interpretVoiceCommand(command, snapshot, {
          supabaseUrl: isSupabaseConfigured ? SUPABASE_URL : undefined,
          supabaseAnonKey: isSupabaseConfigured ? SUPABASE_ANON_KEY : undefined,
          accessToken,
          conversationHistory: history,
          includeTts: voiceReplyEnabled,
          voiceName: voicePreset || 'Leda',
        });

        await applyParsedIntent(intent, accessToken);
      } catch {
        setAikoMood('sad');
        dispatch(
          appendAiChatMessage({
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: 'Waduh, aku lagi agak tersendat nih. Coba tahan mikrofon dan ucapkan ulang ya!',
            source: inputMode === 'chat' ? 'chat' : 'voice_modal',
          })
        );
      } finally {
        setIsProcessing(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    },
    [applyParsedIntent, buildRecentHistory, dispatch, inputMode, isProcessing, voicePreset, voiceReplyEnabled]
  );

  const runAudioCommand = useCallback(
    async (audioBase64: string, mimeType: string) => {
      if (isProcessing || selectIsEffectiveOffline(store.getState())) return;
      const history = buildRecentHistory();
      setMicHint(null);
      setIsProcessing(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);

      try {
        const snapshot = buildVoiceContextSnapshot(store.getState());
        let accessToken: string | null = null;
        if (isSupabaseConfigured) {
          try {
            const { data } = await supabase.auth.getSession();
            accessToken = data?.session?.access_token || null;
          } catch {}
        }

        const res = await interpretVoiceAudio(audioBase64, mimeType, snapshot, {
          supabaseUrl: isSupabaseConfigured ? SUPABASE_URL : undefined,
          supabaseAnonKey: isSupabaseConfigured ? SUPABASE_ANON_KEY : undefined,
          accessToken,
          conversationHistory: history,
          includeTts: voiceReplyEnabled,
          voiceName: voicePreset || 'Leda',
        });

        if (!res.ok || !res.intent) {
          setAikoMood('sad');
          setMicHint(res.error || 'Gagal memproses audio.');
          return;
        }

        const spokenText = (res.intent.transcript || '').trim();
        if (spokenText) {
          dispatch(
            appendAiChatMessage({
              id: `u_${Date.now()}`,
              role: 'user',
              text: spokenText,
              source: 'voice_modal',
            })
          );
        }
        await applyParsedIntent(res.intent, accessToken);
      } catch {
        setAikoMood('sad');
        setMicHint('Terjadi kendala saat mengirim audio ke Aiko.');
      } finally {
        setIsProcessing(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    },
    [applyParsedIntent, buildRecentHistory, dispatch, isProcessing, voicePreset, voiceReplyEnabled]
  );

  // Consume Push-to-Talk payload recorded directly from the center tab-bar Mic button
  useEffect(() => {
    if (!visible || !incomingCommand) return;
    if (lastConsumedCommandIdRef.current === incomingCommand.id) return;
    lastConsumedCommandIdRef.current = incomingCommand.id;

    onConsumeIncomingCommand?.();

    if (incomingCommand.type === 'audio' && incomingCommand.audioBase64) {
      runAudioCommand(incomingCommand.audioBase64, incomingCommand.mimeType || 'audio/webm');
    } else if (incomingCommand.type === 'transcript' && incomingCommand.transcript) {
      runCommand(incomingCommand.transcript);
    } else if (incomingCommand.type === 'hint' && incomingCommand.hintMessage) {
      setMicHint(incomingCommand.hintMessage);
    }
  }, [visible, incomingCommand, onConsumeIncomingCommand, runAudioCommand, runCommand]);

  const handleConfirmHighRisk = useCallback(
    (msgId: string, calls: AiVoiceToolCall[], kind: 'danger' | 'clarify' = 'danger') => {
      const badges: string[] = [];
      const summaries: string[] = [];
      let hadFailure = false;

      for (const call of calls) {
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

      dispatch(resolveAiChatConfirmation({ id: msgId, status: 'confirmed' }));
      dispatch(
        appendAiChatMessage({
          id: `c_${Date.now()}`,
          role: 'assistant',
          text:
            summaries.join('\n') ||
            (kind === 'clarify'
              ? 'Sip, perintahnya sudah aku jalankan ya!'
              : 'Beres, sudah aku hapus ya!'),
          badges,
        })
      );
      setAikoMood(hadFailure ? 'sad' : 'happy');
      triggerHaptic(hadFailure ? 'warning' : 'success');
    },
    [dispatch, onNavigateTab, triggerBackgroundDriveSync]
  );

  const handleCancelHighRisk = useCallback(
    (msgId: string, kind: 'danger' | 'clarify' = 'danger') => {
      dispatch(resolveAiChatConfirmation({ id: msgId, status: 'cancelled' }));
      dispatch(
        appendAiChatMessage({
          id: `x_${Date.now()}`,
          role: 'assistant',
          text:
            kind === 'clarify'
              ? 'Oke sip, batal dijalankan ya. Kasih tahu aja perintah yang kamu mau!'
              : 'Oke sip, batal dihapus ya. Datamu tetap aman!',
        })
      );
      setAikoMood('normal');
    },
    [dispatch]
  );

  const handlePttPressIn = useCallback(async () => {
    if (isProcessing || isEffectiveOffline || pttHoldingRef.current) return;

    SpeechRecognitionService.stopSpeaking();
    setIsSpeaking(false);
    pttHoldingRef.current = true;
    pttPressStartRef.current = Date.now();
    setMicHint(null);
    setInterimText('');
    triggerHaptic('medium');

    const res = await SpeechRecognitionService.startListening(
      {
        onStart: (mode) => {
          if (!pttHoldingRef.current) {
            SpeechRecognitionService.stopListening(true);
            return;
          }
          setIsListening(true);
          setActiveMicMode(mode);
        },
        onInterimResult: (partial) => setInterimText(partial),
        onFinalResult: (finalText) => {
          setIsListening(false);
          setActiveMicMode(null);
          runCommand(finalText);
        },
        onAudioRecorded: (audioBase64, mimeType) => {
          setIsListening(false);
          setActiveMicMode(null);
          runAudioCommand(audioBase64, mimeType);
        },
        onEnd: () => {
          setIsListening(false);
          setActiveMicMode(null);
        },
        onError: (msg) => {
          setIsListening(false);
          setActiveMicMode(null);
          setMicHint(msg);
        },
      },
      { pushToTalk: true }
    );

    if (!res.started) {
      pttHoldingRef.current = false;
      setIsListening(false);
      setActiveMicMode(null);
      if (res.fallbackReason) {
        setMicHint(res.fallbackReason);
      }
    }
  }, [isProcessing, isEffectiveOffline, runCommand, runAudioCommand]);

  const handlePttPressOut = useCallback(async () => {
    if (!pttHoldingRef.current) return;
    pttHoldingRef.current = false;

    const heldMs = Date.now() - pttPressStartRef.current;
    if (heldMs < MIN_PTT_HOLD_MS) {
      await SpeechRecognitionService.stopListening(true);
      setIsListening(false);
      setActiveMicMode(null);
      setInterimText('');
      setMicHint('Tahan tombol mikrofon sambil ngomong ke Aiko, lalu lepas buat kirim ya!');
      return;
    }

    await SpeechRecognitionService.stopListening(false);
    setIsListening(false);
    setActiveMicMode(null);
  }, []);

  const handleSendChat = useCallback(() => {
    const trimmed = chatText.trim();
    if (!trimmed || isProcessing || isEffectiveOffline) return;
    setChatText('');
    triggerHaptic('light');
    runCommand(trimmed);
  }, [chatText, isProcessing, isEffectiveOffline, runCommand]);

  const isChatMode = inputMode === 'chat';

  const statusText = isEffectiveOffline
    ? offlineReason === 'no-internet'
      ? 'Lagi offline — Aiko butuh internet untuk perintah AI'
      : 'Mode Offline aktif di Pengaturan'
    : isListening
      ? `Merekam (${recordingSeconds}d)… lepas untuk kirim`
      : isProcessing
        ? 'Aiko sedang memproses perintahmu…'
        : isSpeaking
          ? 'Aiko sedang menjawab…'
          : isChatMode
            ? 'Ketik perintah jadwal, tugas, ujian, atau sesi fokus'
            : 'Tahan mikrofon untuk bicara · atau ubah ke mode chat';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.overlay, { backgroundColor: theme.overlayBg }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />

          {/* Header with Living Water-Droplet Aiko Avatar */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View style={styles.aikoStageMini}>
                <AikoLiveAvatar
                  size={60}
                  onDark={theme.dark}
                  mood={isEffectiveOffline ? 'sleep' : aikoMood}
                  isListening={isListening}
                  isThinking={isProcessing || (isChatMode && chatText.trim().length > 0)}
                  isSpeaking={isSpeaking}
                  onPress={() => setAikoMood((prev) => (prev === 'happy' ? 'sparkle' : 'happy'))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: theme.text }]}>
                    {isChatMode ? 'Chat dengan Aiko' : 'Aiko Suara'}
                  </Text>
                </View>
                <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={2}>
                  {statusText}
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              {!isEffectiveOffline && onSwitchInputMode ? (
                <TouchableOpacity
                  style={[styles.modeSwitchBtn, { backgroundColor: theme.surfaceAlt }]}
                  onPress={() => {
                    triggerHaptic('selection');
                    onSwitchInputMode(isChatMode ? 'voice' : 'chat');
                  }}
                  accessibilityLabel={isChatMode ? 'Kembali ke mode suara' : 'Beralih ke mode chat'}
                >
                  {isChatMode ? (
                    <Mic size={13} color={theme.textSub} />
                  ) : (
                    <MessageCircle size={13} color={theme.textSub} />
                  )}
                  <Text style={[styles.modeSwitchText, { color: theme.textSub }]}>
                    {isChatMode ? 'Ke Mic' : 'Ke Chat'}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {!isEffectiveOffline && (
                <TouchableOpacity
                  style={[styles.iconBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                  onPress={() => {
                    triggerHaptic('selection');
                    dispatch(toggleVoiceEnabled());
                    SpeechRecognitionService.stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  accessibilityLabel="Aktifkan atau matikan suara balasan Aiko"
                >
                  {voiceReplyEnabled ? (
                    <Volume2 size={16} color={theme.textSub} />
                  ) : (
                    <VolumeX size={16} color={theme.textMuted} />
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.iconBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                onPress={onClose}
                accessibilityLabel="Tutup Aiko"
              >
                <X size={17} color={theme.textSub} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Messages & Quick Examples */}
          <ScrollView
            ref={scrollRef}
            style={styles.feed}
            contentContainerStyle={styles.feedContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.length === 0 ? (
              <View style={[styles.welcomeBox, { backgroundColor: theme.canvas, borderColor: theme.border }]}>
                <Text style={[styles.welcomeTitle, { color: theme.text }]}>
                  Hai! Mau atur jadwal atau tugas apa hari ini?
                </Text>
                <Text style={[styles.welcomeDesc, { color: theme.textSub }]}>
                  {isChatMode
                    ? 'Ketik perintah langsung di bawah, atau ketuk contoh cepat berikut:'
                    : 'Tahan tombol mikrofon di bawah dan ucapkan santai saja, misalnya:'}
                </Text>

                <View style={styles.chipsWrap}>
                  {VOICE_EXAMPLES.map((example) => (
                    <TouchableOpacity
                      key={example}
                      style={[styles.exampleRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      disabled={!isChatMode || isEffectiveOffline || isProcessing}
                      onPress={() => {
                        if (isChatMode && !isEffectiveOffline) {
                          triggerHaptic('light');
                          runCommand(example);
                        }
                      }}
                      activeOpacity={isChatMode ? 0.75 : 1}
                    >
                      {isChatMode ? (
                        <MessageCircle size={13} color={theme.accent} style={{ marginRight: 8 }} />
                      ) : (
                        <Mic size={13} color={theme.accent} style={{ marginRight: 8 }} />
                      )}
                      <Text style={[styles.exampleText, { color: theme.text }]}>{example}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    msg.role === 'user'
                      ? styles.userBubble
                      : [styles.aiBubble, { backgroundColor: theme.canvas, borderColor: theme.border }],
                  ]}
                >
                  {msg.role === 'user' && msg.source === 'voice_ptt' ? (
                    <View style={styles.voiceSourceRow}>
                      <Mic size={10} color="rgba(255,255,255,0.9)" />
                      <Text style={styles.voiceSourceText}>Perintah suara</Text>
                    </View>
                  ) : null}

                  {msg.badges && msg.badges.length > 0 && (
                    <View style={styles.badgesRow}>
                      {msg.badges.map((b, i) => (
                        <View key={i} style={[styles.actionBadge, { backgroundColor: theme.doneBg }]}>
                          <CheckCircle2 size={11} color={theme.doneText} />
                          <Text style={[styles.actionBadgeText, { color: theme.doneText }]}>{b}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <Text
                    style={[
                      styles.bubbleText,
                      msg.role === 'user'
                        ? styles.userBubbleText
                        : [styles.aiBubbleText, { color: theme.text }],
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {msg.role === 'assistant' && msg.navAction ? (
                    <TouchableOpacity
                      style={[
                        styles.navActionBtn,
                        { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        onNavigateTab?.(msg.navAction!.tab, msg.navAction!.params);
                        onClose();
                      }}
                      activeOpacity={0.82}
                    >
                      <BookOpen size={13} color={theme.accent} />
                      <Text style={[styles.navActionBtnText, { color: theme.accent }]}>
                        {msg.navAction.label}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {msg.role === 'assistant' && msg.engineLabel ? (
                    <Text style={[styles.engineLabelText, { color: theme.textMuted }]}>
                      {msg.engineLabel}
                    </Text>
                  ) : null}

                  {msg.pendingConfirmation && !msg.confirmationResolved && (
                    <View
                      style={[
                        styles.confirmBox,
                        msg.confirmationKind === 'clarify'
                          ? { backgroundColor: theme.accentSoft, borderColor: theme.borderActive }
                          : { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                      ]}
                    >
                      <View style={styles.confirmHeader}>
                        <AlertTriangle
                          size={14}
                          color={
                            msg.confirmationKind === 'clarify'
                              ? theme.accent
                              : theme.dangerText
                          }
                        />
                        <Text
                          style={[
                            styles.confirmTitle,
                            {
                              color:
                                msg.confirmationKind === 'clarify'
                                  ? theme.accentSoftText
                                  : theme.dangerText,
                            },
                          ]}
                        >
                          {msg.confirmationKind === 'clarify'
                            ? 'Pastikan Perintah Sudah Sesuai'
                            : 'Konfirmasi Penghapusan'}
                        </Text>
                      </View>
                      <View style={styles.confirmButtons}>
                        <TouchableOpacity
                          style={[
                            styles.confirmCancelBtn,
                            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
                          ]}
                          onPress={() =>
                            handleCancelHighRisk(msg.id, msg.confirmationKind || 'danger')
                          }
                        >
                          <Text style={[styles.confirmCancelText, { color: theme.textSub }]}>Batal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.confirmDangerBtn,
                            msg.confirmationKind === 'clarify' && { backgroundColor: theme.accent },
                          ]}
                          onPress={() =>
                            handleConfirmHighRisk(
                              msg.id,
                              msg.pendingConfirmation!,
                              msg.confirmationKind || 'danger'
                            )
                          }
                        >
                          <Text style={styles.confirmDangerText}>
                            {msg.confirmationKind === 'clarify' ? 'Ya, Sesuai' : 'Ya, Hapus'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              ))
            )}
          </ScrollView>

          {/* Active Processing Pill */}
          {isProcessing ? (
            <View
              style={[
                styles.processingBanner,
                { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
              ]}
            >
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={[styles.processingBannerText, { color: theme.accentSoftText }]}>
                Aiko lagi memproses perintahmu…
              </Text>
            </View>
          ) : null}

          {/* Active Holding Recording Pill */}
          {isListening ? (
            <View
              style={[
                styles.recordingBanner,
                { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
              ]}
            >
              <View style={styles.recordingDot} />
              <Text style={[styles.recordingText, { color: theme.text }]} numberOfLines={2}>
                {activeMicMode === 'web-speech' && interimText
                  ? `"${interimText}"`
                  : `Merekam (${recordingSeconds}d)… lepas untuk kirim`}
              </Text>
            </View>
          ) : null}

          {/* Mic Hint Banner */}
          {micHint ? (
            <View
              style={[
                styles.hintBanner,
                { backgroundColor: theme.warnBg, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.hintText, { color: theme.warnText }]}>{micHint}</Text>
            </View>
          ) : null}

          {/* Bottom Dock: Offline / Chat Text Input / Push-to-Talk Voice */}
          {isEffectiveOffline ? (
            <View style={[styles.offlineDock, { borderTopColor: theme.border }]}>
              <View
                style={[
                  styles.offlineNoticeRow,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              >
                <WifiOff size={16} color={theme.textMuted} />
                <Text style={[styles.offlineNoticeText, { color: theme.textSub }]}>
                  {offlineReason === 'no-internet'
                    ? 'Tidak ada koneksi internet. Perintah AI dinonaktifkan sementara — kelola manual tetap bisa di Beranda & Jadwal.'
                    : 'Mode Offline aktif di Profil › Pengaturan. Matikan untuk mengobrol atau mengetik ke Aiko lagi.'}
                </Text>
              </View>
              <View style={[styles.pttButton, styles.pttButtonOffline]}>
                <MicOff size={19} color="#FFFFFF" />
                <Text style={styles.pttButtonText}>Perintah AI Nonaktif (Offline)</Text>
              </View>
            </View>
          ) : isChatMode ? (
            <View style={[styles.chatDock, { borderTopColor: theme.border }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickPromptsRow}
                keyboardShouldPersistTaps="handled"
              >
                {CHAT_QUICK_PROMPTS.map((prompt) => (
                  <TouchableOpacity
                    key={prompt}
                    style={[styles.quickPromptChip, { backgroundColor: theme.accentSoft }]}
                    onPress={() => {
                      if (!isProcessing) {
                        triggerHaptic('light');
                        runCommand(prompt);
                      }
                    }}
                    disabled={isProcessing}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.quickPromptText, { color: theme.accentSoftText }]}>
                      {prompt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.chatInputRow}>
                <TextInput
                  style={[
                    styles.chatInput,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                  value={chatText}
                  onChangeText={setChatText}
                  placeholder="Ketik perintah untuk Aiko…"
                  placeholderTextColor={theme.textMuted}
                  returnKeyType="send"
                  onSubmitEditing={handleSendChat}
                  editable={!isProcessing}
                />
                <TouchableOpacity
                  style={[
                    styles.chatSendBtn,
                    (!chatText.trim() || isProcessing) && { opacity: 0.45 },
                  ]}
                  onPress={handleSendChat}
                  disabled={!chatText.trim() || isProcessing}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Kirim perintah teks ke Aiko"
                >
                  {isProcessing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Send size={17} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.pttDock, { borderTopColor: theme.border }]}>
              <Pressable
                style={({ pressed }) => [
                  styles.pttButton,
                  isListening && styles.pttButtonListening,
                  isProcessing && styles.pttButtonDisabled,
                  pressed && !isListening && !isProcessing && styles.pttButtonPressed,
                  Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as any) : null,
                ]}
                onPressIn={handlePttPressIn}
                onPressOut={handlePttPressOut}
                disabled={isProcessing}
                accessibilityRole="button"
                accessibilityLabel="Tahan untuk bicara ke Aiko"
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Mic size={21} color="#FFFFFF" strokeWidth={2.2} />
                )}
                <Text style={styles.pttButtonText}>
                  {isProcessing
                    ? 'Aiko Memproses…'
                    : isListening
                      ? `Lepas untuk Kirim (${recordingSeconds}d)`
                      : 'Tahan untuk Bicara ke Aiko'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 27, 51, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '86%',
    minHeight: '56%',
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 16,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  aikoStageMini: {
    width: 64,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 10,
  },
  modeSwitchText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F1B33',
  },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  aiTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    padding: 16,
    gap: 10,
  },
  welcomeBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  welcomeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F1B33',
    marginBottom: 4,
  },
  welcomeDesc: {
    fontSize: 12.5,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 12,
  },
  chipsWrap: {
    gap: 8,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  exampleText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: 16,
    padding: 12,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#2563EB',
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bubbleText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  userBubbleText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  aiBubbleText: {
    color: '#0F1B33',
    fontWeight: '500',
  },
  engineLabelText: {
    marginTop: 6,
    fontSize: 10.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  actionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  actionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  confirmBox: {
    marginTop: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  confirmTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  confirmCancelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  confirmDangerBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    alignItems: 'center',
  },
  confirmDangerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  processingBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  processingBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#1D4ED8',
    fontWeight: '700',
  },
  recordingBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0EA5E9',
  },
  recordingText: {
    flex: 1,
    fontSize: 12,
    color: '#0E1B33',
    fontWeight: '600',
  },
  hintBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hintText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
    lineHeight: 16,
  },
  chatDock: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  quickPromptsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  quickPromptChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  quickPromptText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 13.5,
  },
  chatSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#2474EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pttDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  pttButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#2474EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#2474EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 8,
    elevation: 5,
  },
  pttButtonListening: {
    backgroundColor: '#0EA5E9',
    shadowColor: '#0EA5E9',
    transform: [{ scale: 1.02 }],
  },
  pttButtonPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.98 }],
  },
  pttButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0.1,
  },
  pttButtonOffline: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0.05,
  },
  pttButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  offlineDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 10,
  },
  offlineNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  offlineNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 17,
  },
  voiceSourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
    opacity: 0.88,
  },
  voiceSourceText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.92)',
  },
  navActionBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  navActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
