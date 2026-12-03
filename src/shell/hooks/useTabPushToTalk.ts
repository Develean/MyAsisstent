import { useState, useRef, useCallback, useEffect } from 'react';
import { store } from '../../store/store';
import { selectIsEffectiveOffline } from '../../features/network/networkSlice';
import { SpeechRecognitionService, MicMode } from '../../features/ai/services/speechRecognitionService';
import { IncomingVoiceCommand } from '../../features/ai/components/AiVoiceAssistantModal';
import { triggerHaptic } from '../../shared/utils/haptics';

const HOLD_TO_SPEAK_DELAY_MS = 260;
const DOUBLE_TAP_WINDOW_MS = 360;

export interface StatusPillState {
  text: string;
  tone: 'info' | 'offline';
}

/**
 * Manages the center Tab Bar Push-to-Talk microphone & double-tap Mic-to-Chat toggle,
 * plus the AI Voice/Chat modal presentation state and floating HUD status pill.
 */
export function useTabPushToTalk(isEffectiveOffline: boolean) {
  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [centerMode, setCenterMode] = useState<'voice' | 'chat'>('voice');
  const [voiceModalInputMode, setVoiceModalInputMode] = useState<'voice' | 'chat'>('voice');
  const [isTabPttListening, setIsTabPttListening] = useState(false);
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

  const showStatusPill = useCallback((text: string, tone: 'info' | 'offline' = 'info', ms = 2400) => {
    setStatusPill({ text, tone });
    if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
    statusPillTimerRef.current = setTimeout(() => {
      setStatusPill(null);
    }, ms);
  }, []);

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

  const handleOpenAikoModal = useCallback((mode: 'voice' | 'chat' = 'voice') => {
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
          setIncomingVoiceCommand({
            id: `ptt_txt_${Date.now()}`,
            type: 'transcript',
            transcript: finalText,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
        },
        onAudioRecorded: (audioBase64, mimeType) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          setIncomingVoiceCommand({
            id: `ptt_aud_${Date.now()}`,
            type: 'audio',
            audioBase64,
            mimeType,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
        },
        onEnd: () => {
          setIsTabPttListening(false);
          setTabPttMode(null);
        },
        onError: (msg) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          setIncomingVoiceCommand({
            id: `ptt_err_${Date.now()}`,
            type: 'hint',
            hintMessage: msg,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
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
        setIncomingVoiceCommand({
          id: `ptt_fb_${Date.now()}`,
          type: 'hint',
          hintMessage: res.fallbackReason,
        });
        setVoiceModalInputMode('voice');
        setIsVoiceModalVisible(true);
      }
    }
  }, []);

  const handleTabPttPressIn = useCallback(() => {
    if (selectIsEffectiveOffline(store.getState()) || pttHoldingRef.current) return;
    pttHoldingRef.current = true;
    pttRecordingStartedRef.current = false;
    if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
    pttHoldTimerRef.current = setTimeout(() => {
      if (pttHoldingRef.current) {
        startTabPttRecording();
      }
    }, HOLD_TO_SPEAK_DELAY_MS);
  }, [startTabPttRecording]);

  const handleTabPttPressOut = useCallback(async () => {
    if (!pttHoldingRef.current) return;
    pttHoldingRef.current = false;
    if (pttHoldTimerRef.current) {
      clearTimeout(pttHoldTimerRef.current);
      pttHoldTimerRef.current = null;
    }

    if (pttRecordingStartedRef.current) {
      pttRecordingStartedRef.current = false;
      await SpeechRecognitionService.stopListening(false);
      setIsTabPttListening(false);
      setTabPttMode(null);
      setVoiceModalInputMode('voice');
      setIsVoiceModalVisible(true);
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
      setCenterMode('chat');
      showStatusPill('Mode Chat AI aktif · Ketuk ikon chat untuk mengetik', 'info', 2500);
      return;
    }

    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      showStatusPill('Tahan untuk bicara · Ketuk 2× untuk mode chat', 'info', 2300);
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
      showStatusPill('Mode Suara aktif · Tahan mikrofon untuk bicara', 'info', 2400);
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
    tabPttSeconds,
    tabPttInterim,
    tabPttMode,
    incomingVoiceCommand,
    consumeIncomingCommand: () => setIncomingVoiceCommand(null),
    statusPill,
    handleOpenAikoModal,
    handleOfflineMicPress,
    handleTabPttPressIn,
    handleTabPttPressOut,
    handleChatButtonPress,
    handleSwitchInputMode,
  };
}
