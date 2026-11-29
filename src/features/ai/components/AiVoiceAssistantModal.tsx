import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  Image,
  Animated,
  ActivityIndicator,
} from 'react-native';
import {
  Mic,
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  WifiOff,
  Plus,
} from 'lucide-react-native';
import { store, useAppDispatch, useAppSelector } from '../../../store/store';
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
import { AiVoiceToolCall, ParsedVoiceIntent } from '../services/voiceCommandParser';
import {
  buildVoiceContextSnapshot,
  executeAiToolCall,
  interpretVoiceCommand,
  interpretVoiceAudio,
  synthesizeGeminiVoiceReply,
} from '../services/aiCommandExecutor';
import { SpeechRecognitionService, MicMode } from '../services/speechRecognitionService';

export interface IncomingVoiceCommand {
  id: string;
  type: 'audio' | 'transcript' | 'hint';
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  hintMessage?: string;
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  badges?: string[];
  engineLabel?: string;
  pendingConfirmation?: AiVoiceToolCall[];
  confirmationResolved?: 'confirmed' | 'cancelled';
}

interface AiVoiceAssistantModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenManualAdd: () => void;
  onNavigateTab?: (tab: string) => void;
  incomingCommand?: IncomingVoiceCommand | null;
  onConsumeIncomingCommand?: () => void;
}

const VOICE_EXAMPLES = [
  '"Jadwal hari ini apa saja?"',
  '"Set jadwal Matematika Senin jam 08.00 sampai 09.30"',
  '"Tambah tugas PR Fisika deadline besok"',
  '"Set ujian UTS Kimia 3 hari lagi"',
  '"Mulai fokus 25 menit"',
];

const MIN_PTT_HOLD_MS = 300;

export const AiVoiceAssistantModal: React.FC<AiVoiceAssistantModalProps> = ({
  visible,
  onClose,
  onOpenManualAdd,
  onNavigateTab,
  incomingCommand,
  onConsumeIncomingCommand,
}) => {
  const dispatch = useAppDispatch();
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const offlineReason = useAppSelector(selectOfflineReason);

  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [activeMicMode, setActiveMicMode] = useState<MicMode | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [micHint, setMicHint] = useState<string | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pttPressStartRef = useRef<number>(0);
  const pttHoldingRef = useRef<boolean>(false);
  const lastConsumedCommandIdRef = useRef<string | null>(null);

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

  // Pulsing ring animation while Push-to-Talk is held
  useEffect(() => {
    if (!isListening) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.18,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, pulseAnim]);

  // Clean up speech when modal closes
  useEffect(() => {
    if (!visible) {
      pttHoldingRef.current = false;
      SpeechRecognitionService.stopListening(true);
      SpeechRecognitionService.stopSpeaking();
      setIsListening(false);
      setActiveMicMode(null);
      setInterimText('');
      setMicHint(null);
    }
  }, [visible]);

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
    (intent: ParsedVoiceIntent) => {
      const highRiskCalls = intent.toolCalls.filter((c) => c.riskLevel === 'high');
      const safeCalls = intent.toolCalls.filter((c) => c.riskLevel !== 'high');

      const badges: string[] = [];
      const summaries: string[] = [];

      for (const call of safeCalls) {
        const outcome = executeAiToolCall(call, {
          dispatch,
          getState: store.getState,
          onNavigateTab: (tab) => {
            onNavigateTab?.(tab);
          },
          onScheduleTaskNotification: (taskId, title, deadlineISO) => {
            LocalNotificationService.scheduleTaskDeadlineReminder(taskId, title, deadlineISO);
          },
          onBackgroundDriveSync: triggerBackgroundDriveSync,
        });
        if (outcome.badge) badges.push(outcome.badge);
        if (outcome.summary) summaries.push(outcome.summary);
      }

      const finalReply = summaries.length > 0 ? summaries.join('\n\n') : intent.replyText;

      const assistantMsg: ChatItem = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: finalReply,
        badges: badges.length > 0 ? badges : undefined,
        engineLabel: intent.usedCloudAi ? intent.model || 'gemini-3.8-flash' : 'Mode Lokal',
        pendingConfirmation: highRiskCalls.length > 0 ? highRiskCalls : undefined,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      triggerHaptic('success');

      // Speak reply using natural Gemini 3.8 Flash-Lite Neural TTS (never robotic browser eSpeak!)
      if (voiceReplyEnabled && finalReply && isSupabaseConfigured && !selectIsEffectiveOffline(store.getState())) {
        supabase.auth
          .getSession()
          .then(async ({ data }) => {
            const token = data?.session?.access_token;
            if (!token) return;
            const tts = await synthesizeGeminiVoiceReply(finalReply, {
              supabaseUrl: SUPABASE_URL,
              supabaseAnonKey: SUPABASE_ANON_KEY,
              accessToken: token,
              voiceName: 'Aoede',
            });
            if (tts.ok && tts.audioBase64) {
              await SpeechRecognitionService.playAudioBase64(tts.audioBase64, tts.mimeType);
            }
          })
          .catch(() => {});
      }
    },
    [dispatch, onNavigateTab, triggerBackgroundDriveSync, voiceReplyEnabled]
  );

  const runCommand = useCallback(
    async (rawCommand: string) => {
      const command = rawCommand.trim();
      if (!command || isProcessing) return;

      setIsListening(false);
      setActiveMicMode(null);
      setInterimText('');
      setMicHint(null);
      setIsProcessing(true);

      const userMsgId = `u_${Date.now()}`;
      setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: command }]);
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
        });

        applyParsedIntent(intent);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            text: 'Maaf, ada kendala saat memproses perintah suaramu. Tahan mikrofon dan coba lagi ya.',
          },
        ]);
      } finally {
        setIsProcessing(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    },
    [applyParsedIntent, isProcessing]
  );

  const runAudioCommand = useCallback(
    async (audioBase64: string, mimeType: string) => {
      if (isProcessing) return;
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
        });

        if (!res.ok || !res.intent) {
          setMicHint(res.error || 'Gagal memproses audio.');
          return;
        }

        const spokenText = res.intent.transcript || '(Perintah Suara)';
        setMessages((prev) => [
          ...prev,
          { id: `u_${Date.now()}`, role: 'user', text: spokenText },
        ]);
        applyParsedIntent(res.intent);
      } catch {
        setMicHint('Terjadi kendala saat mengirim audio ke AI.');
      } finally {
        setIsProcessing(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    },
    [applyParsedIntent, isProcessing]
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
    (msgId: string, calls: AiVoiceToolCall[]) => {
      const badges: string[] = [];
      const summaries: string[] = [];

      for (const call of calls) {
        const outcome = executeAiToolCall(call, {
          dispatch,
          getState: store.getState,
          onNavigateTab,
          onBackgroundDriveSync: triggerBackgroundDriveSync,
        });
        if (outcome.badge) badges.push(outcome.badge);
        if (outcome.summary) summaries.push(outcome.summary);
      }

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId ? { ...m, confirmationResolved: 'confirmed' as const } : m
        ),
        {
          id: `c_${Date.now()}`,
          role: 'assistant',
          text: summaries.join('\n') || 'Aksi berhasil dijalankan.',
          badges,
        },
      ]);
      triggerHaptic('success');
    },
    [dispatch, onNavigateTab, triggerBackgroundDriveSync]
  );

  const handleCancelHighRisk = useCallback((msgId: string) => {
    setMessages((prev) => [
      ...prev.map((m) =>
        m.id === msgId ? { ...m, confirmationResolved: 'cancelled' as const } : m
      ),
      {
        id: `x_${Date.now()}`,
        role: 'assistant',
        text: 'Oke, penghapusan dibatalkan. Datamu tetap aman.',
      },
    ]);
  }, []);

  const handlePttPressIn = useCallback(async () => {
    if (isProcessing || isEffectiveOffline || pttHoldingRef.current) return;

    // Immediately stop any ongoing AI voice playback when user starts talking
    SpeechRecognitionService.stopSpeaking();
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
      setMicHint('Tahan tombol mikrofon sambil berbicara, lalu lepas untuk mengirim perintah.');
      return;
    }

    await SpeechRecognitionService.stopListening(false);
    setIsListening(false);
    setActiveMicMode(null);
  }, []);

  const statusText = isEffectiveOffline
    ? offlineReason === 'no-internet'
      ? 'Tidak ada internet — gunakan input manual'
      : 'Mode Offline aktif — gunakan input manual'
    : isListening
      ? `Mendengarkan (${recordingSeconds}d) — lepas untuk kirim`
      : isProcessing
        ? 'Memproses perintah di Gemini 3.8 Flash...'
        : 'Tahan mikrofon untuk mengatur jadwal, tugas & lainnya';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Animated.View
                style={[
                  styles.mascotWrap,
                  isListening && styles.mascotWrapListening,
                  { transform: [{ scale: pulseAnim }] },
                ]}
              >
                <Image
                  source={require('../../../../assets/semangat.png')}
                  style={styles.mascotImg}
                  resizeMode="contain"
                />
              </Animated.View>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>Asisten AI</Text>
                  <View style={styles.aiTag}>
                    <Sparkles size={10} color="#2563EB" />
                    <Text style={styles.aiTagText}>Push-to-Talk</Text>
                  </View>
                </View>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {statusText}
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              {!isEffectiveOffline && (
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => {
                    setVoiceReplyEnabled((prev) => !prev);
                    SpeechRecognitionService.stopSpeaking();
                  }}
                  accessibilityLabel="Aktifkan atau matikan suara balasan AI"
                >
                  {voiceReplyEnabled ? (
                    <Volume2 size={17} color="#475569" />
                  ) : (
                    <VolumeX size={17} color="#94A3B8" />
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.iconBtn}
                onPress={onClose}
                accessibilityLabel="Tutup asisten suara"
              >
                <X size={18} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Messages & Voice Command Inspiration */}
          <ScrollView
            ref={scrollRef}
            style={styles.feed}
            contentContainerStyle={styles.feedContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.welcomeBox}>
                <Text style={styles.welcomeTitle}>Tahan mikrofon & ucapkan perintahmu</Text>
                <Text style={styles.welcomeDesc}>
                  Semua jadwal, tugas, ujian, catatan, hingga timer fokus diatur langsung lewat suara. Contoh yang bisa kamu ucapkan:
                </Text>

                <View style={styles.chipsWrap}>
                  {VOICE_EXAMPLES.map((example) => (
                    <View key={example} style={styles.exampleRow}>
                      <Mic size={13} color="#2563EB" style={{ marginRight: 8 }} />
                      <Text style={styles.exampleText}>{example}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    msg.role === 'user' ? styles.userBubble : styles.aiBubble,
                  ]}
                >
                  {msg.badges && msg.badges.length > 0 && (
                    <View style={styles.badgesRow}>
                      {msg.badges.map((b, i) => (
                        <View key={i} style={styles.actionBadge}>
                          <CheckCircle2 size={11} color="#15803D" />
                          <Text style={styles.actionBadgeText}>{b}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <Text
                    style={[
                      styles.bubbleText,
                      msg.role === 'user' ? styles.userBubbleText : styles.aiBubbleText,
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {msg.role === 'assistant' && msg.engineLabel ? (
                    <Text style={styles.engineLabelText}>{msg.engineLabel}</Text>
                  ) : null}

                  {msg.pendingConfirmation && !msg.confirmationResolved && (
                    <View style={styles.confirmBox}>
                      <View style={styles.confirmHeader}>
                        <AlertTriangle size={14} color="#DC2626" />
                        <Text style={styles.confirmTitle}>Konfirmasi Aksi Penghapusan</Text>
                      </View>
                      <View style={styles.confirmButtons}>
                        <TouchableOpacity
                          style={styles.confirmCancelBtn}
                          onPress={() => handleCancelHighRisk(msg.id)}
                        >
                          <Text style={styles.confirmCancelText}>Batal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.confirmDangerBtn}
                          onPress={() => handleConfirmHighRisk(msg.id, msg.pendingConfirmation!)}
                        >
                          <Text style={styles.confirmDangerText}>Ya, Hapus</Text>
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
            <View style={styles.processingBanner}>
              <ActivityIndicator size="small" color="#2563EB" />
              <Text style={styles.processingBannerText}>
                Memproses perintah di Gemini 3.8 Flash...
              </Text>
            </View>
          ) : null}

          {/* Active Holding Recording Pill */}
          {isListening ? (
            <View style={styles.recordingBanner}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText} numberOfLines={2}>
                {activeMicMode === 'web-speech' && interimText
                  ? `"${interimText}"`
                  : `Mendengarkan (${recordingSeconds}d)... Lepas tombol untuk mengirim`}
              </Text>
            </View>
          ) : null}

          {/* Mic Hint Banner */}
          {micHint ? (
            <View style={styles.hintBanner}>
              <Text style={styles.hintText}>{micHint}</Text>
            </View>
          ) : null}

          {/* Bottom Dock: Push-to-Talk (Online) OR Switch to Manual Input (Offline) */}
          {isEffectiveOffline ? (
            <View style={styles.offlineDock}>
              <View style={styles.offlineNoticeRow}>
                <WifiOff size={16} color="#B45309" />
                <Text style={styles.offlineNoticeText}>
                  {offlineReason === 'no-internet'
                    ? 'Tidak ada koneksi internet. Gunakan Input Manual sementara offline.'
                    : 'Mode Offline aktif di Pengaturan. Gunakan Input Manual.'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.openManualBtn}
                onPress={() => {
                  onClose();
                  onOpenManualAdd();
                }}
                activeOpacity={0.85}
              >
                <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={styles.openManualBtnText}>Buka Input Manual</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.pttDock}>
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
                accessibilityLabel="Tahan untuk bicara ke Asisten AI"
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Mic size={22} color="#FFFFFF" strokeWidth={2.4} />
                )}
                <Text style={styles.pttButtonText}>
                  {isProcessing
                    ? 'Memproses...'
                    : isListening
                      ? `Lepas untuk Kirim (${recordingSeconds}d)`
                      : 'Tahan untuk Bicara'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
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
    backgroundColor: '#F3F6FA',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    minHeight: '56%',
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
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
  mascotWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotWrapListening: {
    backgroundColor: '#FEE2E2',
    borderColor: '#DC2626',
  },
  mascotImg: {
    width: 32,
    height: 32,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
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
    marginTop: 1,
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
    backgroundColor: '#DC2626',
  },
  recordingText: {
    flex: 1,
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '700',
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
  pttDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  pttButton: {
    height: 54,
    borderRadius: 27,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  pttButtonListening: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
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
  pttButtonText: {
    fontSize: 15,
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
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  offlineNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  openManualBtn: {
    height: 50,
    borderRadius: 16,
    backgroundColor: '#D97706',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openManualBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
