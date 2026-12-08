import { Platform } from 'react-native';
import { Audio } from 'expo-av';

export type MicMode = 'web-speech' | 'media-recorder' | 'expo-av';

export interface SpeechCallbacks {
  onStart?: (mode: MicMode) => void;
  onInterimResult?: (transcript: string) => void;
  onFinalResult?: (transcript: string) => void;
  onAudioRecorded?: (audioBase64: string, mimeType: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

type WebSpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
};

export interface SpeechStartOptions {
  pushToTalk?: boolean;
  /** Prefer raw microphone recording -> Gemini multimodal audio over browser Web Speech STT. Defaults to true in pushToTalk mode. */
  preferAudioRecording?: boolean;
}

let activeRecognition: WebSpeechRecognitionInstance | null = null;
let activeMediaRecorder: MediaRecorder | null = null;
let activeMediaStream: MediaStream | null = null;
let activeExpoRecording: Audio.Recording | null = null;
let activeWebAudioPlayer: HTMLAudioElement | null = null;
let activeExpoSound: Audio.Sound | null = null;
let activeAutoStopTimer: ReturnType<typeof setTimeout> | null = null;
let activeTrailingStopTimer: ReturnType<typeof setTimeout> | null = null;
let activeTrailingStopResolve: (() => void) | null = null;
let activeAudioMeterCtx: AudioContext | null = null;
let activeAudioMeterTimer: ReturnType<typeof setInterval> | null = null;
let activePeakRms = 0;
let activeAudioMeterMeasured = false;
let activeRecordingStartedAt = 0;
let activeCallbacks: SpeechCallbacks | null = null;
let webSpeechUnavailableAtRuntime = false;
let activePttWebSpeechTranscript = '';
let activePttDiscardRequested = false;
let activeStartRequestId = 0;
let activePlayRequestId = 0;

const MAX_RECORDING_MS = 30000;
const MIN_RECORDING_MS = 350;
const MIN_AUDIO_BLOB_BYTES = 1200;
const MIN_VOICE_PEAK_RMS = 0.012;
const PTT_TRAILING_BUFFER_MS = 120;

const getWebSpeechConstructor = (): (new () => WebSpeechRecognitionInstance) | null => {
  if (webSpeechUnavailableAtRuntime) return null;
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

const hasWebMediaRecorder = (): boolean => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  return Boolean(
    typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
  );
};

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca rekaman audio'));
    reader.readAsDataURL(blob);
  });

const clearAutoStopTimer = () => {
  if (activeAutoStopTimer) {
    clearTimeout(activeAutoStopTimer);
    activeAutoStopTimer = null;
  }
};

const clearTrailingStopTimer = () => {
  if (activeTrailingStopTimer) {
    clearTimeout(activeTrailingStopTimer);
    activeTrailingStopTimer = null;
  }
  if (activeTrailingStopResolve) {
    const resolve = activeTrailingStopResolve;
    activeTrailingStopResolve = null;
    resolve();
  }
};

const stopAudioLevelMeter = () => {
  if (activeAudioMeterTimer) {
    clearInterval(activeAudioMeterTimer);
    activeAudioMeterTimer = null;
  }
  if (activeAudioMeterCtx) {
    try {
      activeAudioMeterCtx.close().catch(() => {});
    } catch {}
    activeAudioMeterCtx = null;
  }
};

const startAudioLevelMeter = (stream: MediaStream) => {
  stopAudioLevelMeter();
  activePeakRms = 0;
  activeAudioMeterMeasured = false;
  if (typeof window === 'undefined') return;
  const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx: AudioContext = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    activeAudioMeterCtx = ctx;

    activeAudioMeterTimer = setInterval(() => {
      try {
        analyser.getFloatTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i++) {
          const sample = buffer[i];
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        activeAudioMeterMeasured = true;
        if (rms > activePeakRms) activePeakRms = rms;
      } catch {}
    }, 60);
  } catch {
    stopAudioLevelMeter();
  }
};

const stopMediaStreamTracks = () => {
  stopAudioLevelMeter();
  if (activeMediaStream) {
    try {
      activeMediaStream.getTracks().forEach((t) => t.stop());
    } catch {}
    activeMediaStream = null;
  }
};

const buildSpeechRecordingOptions = (): Audio.RecordingOptions => {
  const base = Audio.RecordingOptionsPresets.HIGH_QUALITY;
  return {
    ...base,
    android: {
      ...base.android,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 24000,
    },
    ios: {
      ...base.ios,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 24000,
    },
  };
};

/**
 * Universal cross-platform microphone & speech service:
 * 1. Push-to-Talk on Web: prefers crisp mono MediaRecorder audio -> Gemini 3.8 Flash multimodal (avoids browser STT id-ID errors & mid-sentence network fallbacks).
 * 2. Non-PTT Web fallback: Web Speech API (`id-ID`) if preferred/only option.
 * 3. Native Mobile (Android/iOS/Expo Go): crisp mono AAC via `expo-av` (`audio/mp4`) -> Gemini 3.8 Flash multimodal audio!
 */
export const SpeechRecognitionService = {
  isLiveMicSupported(): boolean {
    if (Platform.OS !== 'web') return true;
    return Boolean(getWebSpeechConstructor() || hasWebMediaRecorder());
  },

  async startListening(
    callbacks: SpeechCallbacks,
    options?: SpeechStartOptions
  ): Promise<{ started: boolean; mode?: MicMode; fallbackReason?: string }> {
    await this.stopListening(true);
    const requestId = ++activeStartRequestId;
    activeCallbacks = callbacks;
    activePttWebSpeechTranscript = '';
    activePttDiscardRequested = false;
    activeRecordingStartedAt = 0;
    const isPtt = Boolean(options?.pushToTalk);
    const preferAudio = options?.preferAudioRecording ?? isPtt;

    // 1. Web Speech API (used only when audio recording is not preferred or MediaRecorder is unavailable)
    const SpeechCtor = getWebSpeechConstructor();
    if (SpeechCtor && (!preferAudio || !hasWebMediaRecorder())) {
      try {
        const recognition = new SpeechCtor();
        recognition.lang = 'id-ID';
        recognition.interimResults = true;
        recognition.continuous = isPtt;
        recognition.maxAlternatives = 1;

        let deliveredFinal = false;

        recognition.onstart = () => {
          callbacks.onStart?.('web-speech');
        };

        recognition.onresult = (event: any) => {
          let fullFinal = '';
          let fullInterim = '';
          for (let i = 0; i < event.results.length; i++) {
            const piece = event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) fullFinal += `${piece} `;
            else fullInterim += piece;
          }
          const combined = `${fullFinal}${fullInterim}`.trim();
          if (combined) {
            activePttWebSpeechTranscript = combined;
            callbacks.onInterimResult?.(combined);
          }
          if (!isPtt && fullFinal.trim()) {
            deliveredFinal = true;
            callbacks.onFinalResult?.(fullFinal.trim());
          }
        };

        recognition.onerror = (event: any) => {
          const code = event?.error || 'unknown';
          if (code === 'network' && hasWebMediaRecorder()) {
            // Brave / Linux Chromium expose webkitSpeechRecognition without Google STT backend.
            // Switch seamlessly to MediaRecorder -> Gemini 3.8 Flash Audio!
            webSpeechUnavailableAtRuntime = true;
            activeRecognition = null;
            this.startListening(callbacks, options).then((fallbackRes) => {
              if (!fallbackRes.started && fallbackRes.fallbackReason) {
                callbacks.onError?.(fallbackRes.fallbackReason);
              }
            });
            return;
          }
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            callbacks.onError?.('Izin mikrofon ditolak. Izinkan akses mikrofon di browser.');
          } else if (code === 'no-speech') {
            callbacks.onError?.('Tidak ada suara terdeteksi. Tahan mikrofon dan ucapkan perintahmu lebih dekat.');
          } else if (code !== 'aborted') {
            callbacks.onError?.(`Kendala mikrofon (${code}). Coba tahan mikrofon lagi.`);
          }
        };

        recognition.onend = () => {
          const captured = activePttWebSpeechTranscript.trim();
          const shouldDiscard = activePttDiscardRequested;
          activeRecognition = null;
          activePttWebSpeechTranscript = '';
          callbacks.onEnd?.();
          if (isPtt && !shouldDiscard && !deliveredFinal && captured) {
            deliveredFinal = true;
            callbacks.onFinalResult?.(captured);
          }
        };

        activeRecognition = recognition;
        recognition.start();
        return { started: true, mode: 'web-speech' };
      } catch {
        activeRecognition = null;
        // Fall through to MediaRecorder
      }
    }

    // 2. Universal Web Audio Recorder (Firefox, Brave, Linux Chromium, Safari) -> Gemini 3.8 Flash Audio!
    if (hasWebMediaRecorder()) {
      try {
        // Request compact mono speech audio so uploads are 5-8x smaller & faster
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (requestId !== activeStartRequestId) {
          stream.getTracks().forEach((t) => t.stop());
          return { started: false };
        }
        activeMediaStream = stream;
        startAudioLevelMeter(stream);

        const preferredMimes = [
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/ogg;codecs=opus',
          'audio/mp4',
        ];
        const chosenMime =
          preferredMimes.find((m) => {
            try {
              return MediaRecorder.isTypeSupported(m);
            } catch {
              return false;
            }
          }) || '';

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, {
            ...(chosenMime ? { mimeType: chosenMime } : {}),
            audioBitsPerSecond: 24000,
          });
        } catch {
          recorder = chosenMime
            ? new MediaRecorder(stream, { mimeType: chosenMime })
            : new MediaRecorder(stream);
        }

        const chunks: Blob[] = [];
        recorder.ondataavailable = (e: BlobEvent) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          clearAutoStopTimer();
          const durationMs = activeRecordingStartedAt ? Date.now() - activeRecordingStartedAt : 0;
          const peakRms = activePeakRms;
          const measuredAudio = activeAudioMeterMeasured;
          stopMediaStreamTracks();
          const finalMime = (recorder.mimeType || chosenMime || 'audio/webm').split(';')[0];
          activeMediaRecorder = null;

          if (chunks.length === 0) {
            callbacks.onEnd?.();
            return;
          }

          try {
            const blob = new Blob(chunks, { type: finalMime });
            if (durationMs < MIN_RECORDING_MS || blob.size < MIN_AUDIO_BLOB_BYTES) {
              callbacks.onError?.('Rekaman terlalu singkat. Tahan tombol mikrofon agak lebih lama saat bicara ya.');
              callbacks.onEnd?.();
              return;
            }
            if (measuredAudio && peakRms < MIN_VOICE_PEAK_RMS) {
              callbacks.onError?.('Suaramu belum terdengar jelas (mikrofon terlalu pelan/hening). Coba bicara lebih dekat ya.');
              callbacks.onEnd?.();
              return;
            }
            const base64 = await blobToBase64(blob);
            callbacks.onEnd?.();
            callbacks.onAudioRecorded?.(base64, finalMime);
          } catch {
            callbacks.onError?.('Gagal memproses rekaman audio.');
            callbacks.onEnd?.();
          }
        };

        activeMediaRecorder = recorder;
        activeRecordingStartedAt = Date.now();
        // Record as a single complete container blob so WebM headers are always intact
        recorder.start();
        callbacks.onStart?.('media-recorder');

        activeAutoStopTimer = setTimeout(() => {
          this.stopListening(false);
        }, MAX_RECORDING_MS);

        return { started: true, mode: 'media-recorder' };
      } catch (err: any) {
        stopMediaStreamTracks();
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          return {
            started: false,
            fallbackReason:
              'Izin mikrofon ditolak browser. Klik ikon gembok/mikrofon di address bar browser lalu pilih Izinkan.',
          };
        }
        if (name === 'NotFoundError') {
          return {
            started: false,
            fallbackReason:
              'Perangkat mikrofon tidak ditemukan. Pastikan mic tersambung, atau ketik perintah di kolom bawah.',
          };
        }
        return {
          started: false,
          fallbackReason: `Gagal mengakses mikrofon (${err?.message || name}). Gunakan kolom ketik di bawah.`,
        };
      }
    }

    // 3. Native Mobile (Android / iOS / Expo Go) via expo-av Audio.Recording -> Gemini 3.8 Flash Audio!
    if (Platform.OS !== 'web') {
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted) {
          return {
            started: false,
            fallbackReason: 'Izin mikrofon ditolak. Aktifkan izin mikrofon di Pengaturan HP atau ketik perintahmu.',
          };
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording } = await Audio.Recording.createAsync(buildSpeechRecordingOptions());
        if (requestId !== activeStartRequestId) {
          await recording.stopAndUnloadAsync().catch(() => {});
          await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
          return { started: false };
        }
        activeExpoRecording = recording;
        activeRecordingStartedAt = Date.now();
        callbacks.onStart?.('expo-av');

        activeAutoStopTimer = setTimeout(() => {
          this.stopListening(false);
        }, MAX_RECORDING_MS);

        return { started: true, mode: 'expo-av' };
      } catch (err: any) {
        activeExpoRecording = null;
        return {
          started: false,
          fallbackReason: `Gagal menyalakan mikrofon (${err?.message || 'audio error'}). Gunakan kolom ketik di bawah.`,
        };
      }
    }

    return {
      started: false,
      fallbackReason:
        'Browser ini tidak menyediakan akses mikrofon (pastikan dibuka di localhost atau HTTPS). Ketik perintahmu langsung di kolom bawah.',
    };
  },

  async stopListening(discardAudio = false): Promise<void> {
    clearTrailingStopTimer();
    if (discardAudio) {
      // Cancel any in-flight async startListening (e.g. released while mic permission dialog was open)
      activeStartRequestId++;
    }
    clearAutoStopTimer();
    activePttDiscardRequested = discardAudio;

    const hasActiveCapture = Boolean(activeRecognition || activeMediaRecorder || activeExpoRecording);
    if (!discardAudio && hasActiveCapture) {
      // Keep the microphone open briefly after finger release so the final word is never clipped
      await new Promise<void>((resolve) => {
        activeTrailingStopResolve = resolve;
        activeTrailingStopTimer = setTimeout(() => {
          activeTrailingStopTimer = null;
          activeTrailingStopResolve = null;
          resolve();
        }, PTT_TRAILING_BUFFER_MS);
      });
      if (activePttDiscardRequested) return;
    }

    if (activeRecognition) {
      try {
        if (discardAudio) activeRecognition.abort();
        else activeRecognition.stop();
      } catch {}
      activeRecognition = null;
    }

    if (activeMediaRecorder) {
      const rec = activeMediaRecorder;
      if (discardAudio) {
        rec.onstop = null;
        activeMediaRecorder = null;
        try {
          if (rec.state !== 'inactive') rec.stop();
        } catch {}
        stopMediaStreamTracks();
      } else {
        try {
          if (rec.state !== 'inactive') rec.stop();
        } catch {
          activeMediaRecorder = null;
          stopMediaStreamTracks();
        }
      }
    }

    if (activeExpoRecording) {
      const rec = activeExpoRecording;
      const cb = activeCallbacks;
      const durationMs = activeRecordingStartedAt ? Date.now() - activeRecordingStartedAt : 0;
      activeExpoRecording = null;
      try {
        await rec.stopAndUnloadAsync();
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
        const uri = rec.getURI();
        cb?.onEnd?.();

        if (!discardAudio && uri) {
          const response = await fetch(uri);
          const blob = await response.blob();
          if (durationMs < MIN_RECORDING_MS || blob.size < MIN_AUDIO_BLOB_BYTES) {
            cb?.onError?.('Rekaman terlalu singkat. Tahan tombol mikrofon agak lebih lama saat bicara ya.');
            return;
          }
          const base64 = await blobToBase64(blob);
          cb?.onAudioRecorded?.(base64, 'audio/m4a');
        }
      } catch {
        cb?.onEnd?.();
      }
    }
  },

  /**
   * Plays natural neural TTS audio (base64 WAV/MP3 from Gemini 3.8 Flash-Lite TTS)
   * across Web (HTML5 Audio) and Native Mobile (expo-av Audio.Sound).
   * Deliberately avoids robotic browser eSpeak speechSynthesis on Linux.
   */
  async playAudioBase64(
    audioBase64: string,
    mimeType = 'audio/wav',
    callbacks?: { onStart?: () => void; onEnd?: () => void }
  ): Promise<void> {
    await this.stopSpeaking();
    const playRequestId = ++activePlayRequestId;
    const dataUri = `data:${mimeType};base64,${audioBase64}`;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof (window as any).Audio !== 'undefined') {
      try {
        const audio = new (window as any).Audio(dataUri) as HTMLAudioElement;
        audio.preload = 'auto';
        if (playRequestId !== activePlayRequestId) {
          callbacks?.onEnd?.();
          return;
        }
        activeWebAudioPlayer = audio;
        audio.onplay = () => {
          if (playRequestId === activePlayRequestId) callbacks?.onStart?.();
        };
        audio.onended = () => {
          if (activeWebAudioPlayer === audio) activeWebAudioPlayer = null;
          callbacks?.onEnd?.();
        };
        audio.onerror = () => {
          if (activeWebAudioPlayer === audio) activeWebAudioPlayer = null;
          callbacks?.onEnd?.();
        };
        await audio.play();
      } catch {
        if (playRequestId === activePlayRequestId) activeWebAudioPlayer = null;
        callbacks?.onEnd?.();
      }
      return;
    }

    if (Platform.OS !== 'web') {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
        if (playRequestId !== activePlayRequestId) {
          callbacks?.onEnd?.();
          return;
        }
        const { sound } = await Audio.Sound.createAsync(
          { uri: dataUri },
          { shouldPlay: true }
        );
        if (playRequestId !== activePlayRequestId) {
          sound.stopAsync().catch(() => {});
          sound.unloadAsync().catch(() => {});
          callbacks?.onEnd?.();
          return;
        }
        activeExpoSound = sound;
        callbacks?.onStart?.();
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            sound.unloadAsync().catch(() => {});
            if (activeExpoSound === sound) activeExpoSound = null;
            callbacks?.onEnd?.();
          }
        });
      } catch {
        if (playRequestId === activePlayRequestId) activeExpoSound = null;
        callbacks?.onEnd?.();
      }
    }
  },

  async stopSpeaking(): Promise<void> {
    activePlayRequestId++;
    if (activeWebAudioPlayer) {
      try {
        activeWebAudioPlayer.pause();
        activeWebAudioPlayer.currentTime = 0;
      } catch {}
      activeWebAudioPlayer = null;
    }
    if (activeExpoSound) {
      const s = activeExpoSound;
      activeExpoSound = null;
      try {
        await s.stopAsync();
        await s.unloadAsync();
      } catch {}
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  },
};
