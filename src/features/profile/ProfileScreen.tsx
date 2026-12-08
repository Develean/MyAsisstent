import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Alert,
  Share,
} from 'react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useAppSelector, useAppDispatch } from '../../store/store';
import { updateProfile } from '../user/userSlice';
import { clearSession, updateNeedsCredentials } from '../auth/authSlice';
import {
  setManualOfflineMode,
  selectIsEffectiveOffline,
} from '../network/networkSlice';
import {
  AIKO_VOICE_OPTIONS,
  AikoVoicePresetId,
  deriveFallbackUsername,
  NotificationPrefs,
  setUsername,
  setVoicePreset,
  toggleDarkMode,
  toggleNotificationPref,
  toggleVoiceEnabled,
} from '../settings/settingsSlice';
import {
  supabase,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
} from '../auth/services/supabaseAuth';
import { synthesizeGeminiVoiceReply } from '../ai/services/aiCommandExecutor';
import { SpeechRecognitionService } from '../ai/services/speechRecognitionService';
import { AiPreferencesCard } from './components/AiPreferencesCard';
import { NetworkMonitorService } from '../network/services/networkMonitorService';
import { GoogleIntegrationService } from '../auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../storage/services/googleDriveSyncOrchestrator';
import { SecureCredentialsBanner } from '../auth/components/SecureCredentialsBanner';
import { CompleteCredentialsModal } from '../auth/components/CompleteCredentialsModal';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { WaterWaveHeader } from '../../shared/components/WaterWaveHeader';
import { useAppTheme } from '../../shared/theme/appTheme';
import { RestoreDataModal } from './components/RestoreDataModal';
import { GoogleDriveConnectionCard } from './components/GoogleDriveConnectionCard';
import { LocalDataRepository } from '../../db/repository';
import { triggerHaptic } from '../../shared/utils/haptics';
import {
  User as UserIcon,
  Bell,
  Settings,
  ChevronRight,
  ChevronLeft,
  Moon,
  WifiOff,
  Cloud,
  Volume2,
  VolumeX,
  Share2,
  RotateCcw,
  LogOut,
  Check,
  Play,
} from 'lucide-react-native';

type ProfileView = 'main' | 'account' | 'notifications' | 'settings';

export const ProfileScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const layout = useScreenLayoutMetrics();

  const user = useAppSelector((state) => state.user);
  const authUser = useAppSelector((state) => state.auth.user);
  const tasks = useAppSelector((state) => state.tasks.tasks);
  const focus = useAppSelector((state) => state.focus);
  const settings = useAppSelector((state) => state.settings);
  const isDeviceOnline = useAppSelector((state) => state.network.isDeviceOnline);
  const manualOfflineMode = useAppSelector((state) => state.network.manualOfflineMode);
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);

  const [view, setView] = useState<ProfileView>('main');
  const [driveExpanded, setDriveExpanded] = useState(false);
  const [voiceExpanded, setVoiceExpanded] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState<AikoVoicePresetId | null>(null);
  const [driveConnected, setDriveConnected] = useState(false);
  const [isRestoreModalVisible, setIsRestoreModalVisible] = useState(false);
  const [isCompleteModalVisible, setIsCompleteModalVisible] = useState(false);
  const [aikoImpulse, setAikoImpulse] = useState(0);

  // Account editor fields
  const effectiveUsername =
    settings.username || user.username || deriveFallbackUsername(user.name, authUser?.email);
  const [nameInput, setNameInput] = useState(user.name || '');
  const [usernameInput, setUsernameInput] = useState(effectiveUsername);
  const [schoolInput, setSchoolInput] = useState(user.school || '');
  const [gradeInput, setGradeInput] = useState(user.grade || '');
  const [accountSaved, setAccountSaved] = useState(false);

  const refreshDriveStatus = useCallback(async () => {
    try {
      const conn = await GoogleIntegrationService.getConnectionStatus();
      setDriveConnected(conn.isConnected);
    } catch { }
  }, []);

  useEffect(() => {
    refreshDriveStatus();
  }, [refreshDriveStatus, view]);

  useEffect(() => {
    if (view === 'account') {
      setNameInput(user.name || '');
      setUsernameInput(effectiveUsername);
      setSchoolInput(user.school || '');
      setGradeInput(user.grade || '');
      setAccountSaved(false);
    }
  }, [view, user.name, user.school, user.grade, effectiveUsername]);

  const completedTasksCount = tasks.filter((t) => t.isCompleted).length;
  const focusSessionsCount = focus.completedSessions || 0;
  const activeNotifsCount = Object.values(settings.notifications).filter(Boolean).length;
  const activeVoiceOption =
    AIKO_VOICE_OPTIONS.find((v) => v.id === settings.voicePreset) || AIKO_VOICE_OPTIONS[0];

  const milestones = [1, 7, 14, 30];

  const handleSaveAccount = () => {
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      Alert.alert('Nama Wajib Diisi', 'Silakan masukkan nama lengkapmu.');
      return;
    }
    const trimmedSchool = schoolInput.trim();
    const trimmedGrade = gradeInput.trim();

    const cleanUsername = (
      usernameInput || deriveFallbackUsername(trimmedName, authUser?.email)
    )
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9._-]/g, '');

    LocalDataRepository.saveUserProfile({
      name: trimmedName,
      username: cleanUsername,
      school: trimmedSchool,
      grade: trimmedGrade,
      currentLevel: user.currentLevel,
      levelTitle: user.levelTitle,
      currentExp: user.currentExp,
      maxExp: user.maxExp,
      streakDays: user.streakDays,
      lastActiveDate: user.lastActiveDate,
      hasCompletedOnboarding: true,
    });

    dispatch(
      updateProfile({
        name: trimmedName,
        username: cleanUsername,
        school: trimmedSchool,
        grade: trimmedGrade,
      })
    );
    dispatch(setUsername(cleanUsername));
    triggerHaptic('success');
    setAccountSaved(true);
    setTimeout(() => setAccountSaved(false), 2200);
  };

  const handlePreviewVoice = async (voiceId: AikoVoicePresetId) => {
    if (!settings.voiceEnabled) {
      return;
    }
    if (isEffectiveOffline) {
      Alert.alert('Mode Offline', 'Matikan Mode Offline untuk mencoba pratinjau suara Aiko.');
      return;
    }
    if (!isSupabaseConfigured) {
      Alert.alert('Suara Dipilih', `Suara Aiko disetel ke ${voiceId}.`);
      return;
    }
    setPreviewingVoice(voiceId);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        Alert.alert('Suara Dipilih', `Suara Aiko disetel ke ${voiceId}.`);
        return;
      }
      const tts = await synthesizeGeminiVoiceReply(
        'Halo! Aku Aiko, siap menemani jadwal dan sesi fokus belajarmu hari ini.',
        {
          supabaseUrl: SUPABASE_URL,
          supabaseAnonKey: SUPABASE_ANON_KEY,
          accessToken: token,
          voiceName: voiceId,
        }
      );
      if (tts.ok && tts.audioBase64) {
        await SpeechRecognitionService.playAudioBase64(tts.audioBase64, tts.mimeType);
      }
    } catch {
      // Quiet fallback
    } finally {
      setPreviewingVoice(null);
    }
  };

  const handleToggleOffline = async () => {
    const nextValue = !manualOfflineMode;
    triggerHaptic('selection');
    dispatch(setManualOfflineMode(nextValue));
    await NetworkMonitorService.saveManualOfflinePreference(nextValue);

    if (!nextValue && isDeviceOnline) {
      GoogleIntegrationService.getConnectionStatus()
        .then((conn) => {
          if (conn.isConnected) {
            GoogleDriveSyncOrchestrator.syncNow().catch(() => { });
          }
        })
        .catch(() => { });
    }
  };

  const handleBackupNow = async () => {
    try {
      const backupData = {
        app: 'MyAsisten',
        exportedAt: new Date().toISOString(),
        profile: {
          name: user.name || 'Siswa',
          username: effectiveUsername,
          school: user.school || '',
          grade: user.grade || '',
          streakDays: user.streakDays || 0,
          currentExp: user.currentExp || 0,
          currentLevel: user.currentLevel || 1,
          levelTitle: user.levelTitle || 'Pelajar Baru',
        },
        subjects: LocalDataRepository.loadSubjects(),
        schedules: LocalDataRepository.loadSchedules(),
        tasks: LocalDataRepository.loadTasks(),
        exams: LocalDataRepository.loadExams(),
        notes: LocalDataRepository.loadNotes(),
      };
      await Share.share({
        title: `Backup_MyAsisten_${new Date().toISOString().split('T')[0]}.json`,
        message: JSON.stringify(backupData, null, 2),
      });
    } catch {
      Alert.alert('Gagal Mencadangkan', 'Terjadi kendala saat mengekspor data cadangan.');
    }
  };

  const executeLogout = async () => {
    await LocalDataRepository.clearActiveSession();
    dispatch(clearSession());
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const msg = authUser?.needsCredentials
        ? 'Akun belum memiliki sandi. Tetap keluar dari akun ini?'
        : 'Apakah kamu yakin ingin keluar dari akun ini?';
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        if (window.confirm(msg)) {
          executeLogout();
        }
      } else {
        executeLogout();
      }
      return;
    }

    if (authUser?.needsCredentials) {
      Alert.alert(
        'Akun Belum Memiliki Sandi',
        'Lengkapi email & kata sandi terlebih dahulu agar kamu bisa masuk kembali ke akun ini.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Tetap Keluar',
            style: 'destructive',
            onPress: executeLogout,
          },
          {
            text: 'Lengkapi Akun',
            onPress: () => setIsCompleteModalVisible(true),
          },
        ]
      );
      return;
    }

    Alert.alert('Konfirmasi Keluar', 'Apakah kamu yakin ingin keluar dari akun ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: executeLogout,
      },
    ]);
  };

  const { s, fs } = layout;
  const topPadding = layout.getHeaderTopPadding(12);
  const bottomScrollPadding = layout.bottomScrollPadding;

  const renderSubHeader = (title: string) => (
    <View
      style={[
        styles.subHeader,
        {
          paddingTop: topPadding,
          backgroundColor: theme.surface,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.backBtn, { backgroundColor: theme.surfaceAlt }]}
        onPress={() => {
          triggerHaptic('light');
          setView('main');
        }}
        activeOpacity={0.8}
        accessibilityLabel="Kembali ke Profil"
      >
        <ChevronLeft size={19} color={theme.text} strokeWidth={2} />
      </TouchableOpacity>
      <Text style={[styles.subHeaderTitle, { color: theme.text }]}>{title}</Text>
    </View>
  );

  // =========================================================================
  // SUB-VIEW 1: AKUN (Username, Nama, Sekolah, Kelas, Email)
  // =========================================================================
  if (view === 'account') {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
        {renderSubHeader('Akun')}
        <ScrollView
          contentContainerStyle={[
            styles.subContent,
            layout.contentFrameStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              paddingBottom: bottomScrollPadding,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.accountPreviewCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.accountAikoBox}>
              <AikoLiveAvatar size={60} pose="diam" onDark={theme.dark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountPreviewName, { color: theme.text }]} numberOfLines={1}>
                {nameInput.trim() || user.name || 'Teman Belajar'}
              </Text>
              <Text style={[styles.accountPreviewMeta, { color: theme.textMuted }]} numberOfLines={1}>
                @{usernameInput || effectiveUsername} · Lv. {user.currentLevel || 1}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.formCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Nama lengkap</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.borderStrong,
                    color: theme.text,
                  },
                ]}
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Nama lengkapmu"
                placeholderTextColor={theme.textMuted}
                maxLength={50}
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Username</Text>
              <View
                style={[
                  styles.usernameWrap,
                  { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
                ]}
              >
                <Text style={[styles.atPrefix, { color: theme.textMuted }]}>@</Text>
                <TextInput
                  style={[styles.usernameInput, { color: theme.text }]}
                  value={usernameInput}
                  onChangeText={setUsernameInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="username"
                  placeholderTextColor={theme.textMuted}
                  maxLength={32}
                />
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Sekolah</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                  value={schoolInput}
                  onChangeText={setSchoolInput}
                  placeholder="SMA / Kampus"
                  placeholderTextColor={theme.textMuted}
                  maxLength={50}
                />
              </View>

              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Kelas</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                  value={gradeInput}
                  onChangeText={setGradeInput}
                  placeholder="XI IPA 2"
                  placeholderTextColor={theme.textMuted}
                  maxLength={40}
                />
              </View>
            </View>

            <View style={[styles.emailRow, { borderTopColor: theme.border }]}>
              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Email akun</Text>
              <Text style={[styles.emailValue, { color: theme.textSub }]} numberOfLines={1}>
                {authUser?.email || 'Akun lokal'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.savePrimaryBtn, { backgroundColor: theme.ctaBg }]}
            onPress={handleSaveAccount}
            activeOpacity={0.86}
          >
            <Text style={[styles.savePrimaryBtnText, { color: theme.ctaText }]}>
              {accountSaved ? 'Informasi akun tersimpan' : 'Simpan perubahan'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // SUB-VIEW 2: NOTIFIKASI
  // =========================================================================
  if (view === 'notifications') {
    const notifItems: Array<{
      key: keyof NotificationPrefs;
      title: string;
      desc: string;
    }> = [
        { key: 'classes', title: 'Pengingat kelas', desc: '15 menit sebelum pelajaran mulai' },
        { key: 'exams', title: 'Hitung mundur ujian', desc: 'Pengingat H-3, H-1 & hari H' },
        { key: 'focus', title: 'Selesai sesi fokus', desc: 'Notifikasi klaim EXP & streak' },
        { key: 'aiko', title: 'Sapaan proaktif Aiko', desc: 'Saran review singkat harian' },
      ];

    return (
      <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
        {renderSubHeader('Notifikasi')}
        <ScrollView
          contentContainerStyle={[
            styles.subContent,
            layout.contentFrameStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              paddingBottom: bottomScrollPadding,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.subSectionHint, { color: theme.textSub }]}>
            Atur jenis pengingat yang boleh dikirim
          </Text>

          <View
            style={[
              styles.menuListCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {notifItems.map((it, idx) => {
              const isOn = settings.notifications[it.key];
              const isLast = idx === notifItems.length - 1;
              return (
                <TouchableOpacity
                  key={it.key}
                  style={[
                    styles.menuRow,
                    !isLast && { borderBottomWidth: 1, borderBottomColor: theme.border },
                  ]}
                  onPress={() => {
                    triggerHaptic('selection');
                    dispatch(toggleNotificationPref(it.key));
                  }}
                  activeOpacity={0.78}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.menuRowTitle, { color: theme.text }]}>{it.title}</Text>
                    <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>{it.desc}</Text>
                  </View>
                  <View
                    style={[
                      styles.togglePill,
                      { backgroundColor: isOn ? '#2474EB' : theme.badgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.togglePillText,
                        { color: isOn ? '#FFFFFF' : theme.badgeText },
                      ]}
                    >
                      {isOn ? 'Aktif' : 'Mati'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // SUB-VIEW 3: PENGATURAN (Dark Mode, Mode Offline, Google Drive, Suara Aiko)
  // =========================================================================
  if (view === 'settings') {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
        {renderSubHeader('Pengaturan')}
        <ScrollView
          contentContainerStyle={[
            styles.subContent,
            layout.contentFrameStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              paddingBottom: bottomScrollPadding,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.subSectionHint, { color: theme.textSub }]}>
            Tampilan, koneksi, cadangan &amp; suara Aiko
          </Text>

          <View
            style={[
              styles.menuListCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {/* 1. Mode Gelap */}
            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 1, borderBottomColor: theme.border }]}
              onPress={() => {
                triggerHaptic('selection');
                dispatch(toggleDarkMode());
              }}
              activeOpacity={0.78}
            >
              <View style={styles.menuRowLeft}>
                <Moon
                  size={19}
                  color={settings.darkMode ? theme.accent : theme.textSub}
                  strokeWidth={1.75}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Mode gelap</Text>
                  <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                    {settings.darkMode ? 'Tema air malam aktif' : 'Tema terang porselen'}
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: settings.darkMode ? '#2474EB' : theme.badgeBg },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: settings.darkMode ? '#FFFFFF' : theme.badgeText },
                  ]}
                >
                  {settings.darkMode ? 'Aktif' : 'Mati'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* 2. Mode Offline */}
            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 1, borderBottomColor: theme.border }]}
              onPress={handleToggleOffline}
              activeOpacity={0.78}
            >
              <View style={styles.menuRowLeft}>
                <WifiOff
                  size={19}
                  color={isEffectiveOffline ? theme.accent : theme.textSub}
                  strokeWidth={1.75}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Mode offline</Text>
                  <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                    {!isDeviceOnline
                      ? 'Perangkat tanpa internet · AI nonaktif'
                      : manualOfflineMode
                        ? 'Perintah suara & chat AI nonaktif'
                        : 'Nonaktifkan suara & chat AI'}
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.togglePill,
                  { backgroundColor: manualOfflineMode ? '#2474EB' : theme.badgeBg },
                ]}
              >
                <Text
                  style={[
                    styles.togglePillText,
                    { color: manualOfflineMode ? '#FFFFFF' : theme.badgeText },
                  ]}
                >
                  {manualOfflineMode ? 'Aktif' : 'Mati'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* 3. Google Drive */}
            <TouchableOpacity
              style={[styles.menuRow, { borderBottomWidth: 1, borderBottomColor: theme.border }]}
              onPress={() => {
                triggerHaptic('light');
                setDriveExpanded((prev) => !prev);
              }}
              activeOpacity={0.78}
            >
              <View style={styles.menuRowLeft}>
                <Cloud size={19} color={theme.textSub} strokeWidth={1.75} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Google Drive</Text>
                  <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                    {driveConnected ? 'Cadangan otomatis aktif' : 'Ketuk untuk kelola sinkronisasi'}
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  styles.driveStatusText,
                  { color: driveConnected ? theme.doneText : theme.textMuted },
                ]}
              >
                {driveConnected ? 'Terhubung' : 'Atur'}
              </Text>
            </TouchableOpacity>

            {/* 4. Suara Aiko */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                triggerHaptic('selection');
                setVoiceExpanded((prev) => !prev);
              }}
              activeOpacity={0.78}
            >
              <View style={styles.menuRowLeft}>
                {settings.voiceEnabled ? (
                  <Volume2 size={19} color={theme.textSub} strokeWidth={1.75} />
                ) : (
                  <VolumeX size={19} color={theme.textMuted} strokeWidth={1.75} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>Suara Aiko</Text>
                  <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                    {settings.voiceEnabled
                      ? `${activeVoiceOption.label} · ${activeVoiceOption.subtitle}`
                      : 'Nonaktif · Balasan suara hening'}
                  </Text>
                </View>
              </View>
              <ChevronRight
                size={17}
                color={theme.chevColor}
                style={voiceExpanded ? { transform: [{ rotate: '90deg' }] } : undefined}
              />
            </TouchableOpacity>
          </View>

          {/* Expandable Voice Controls & Preset Picker with Preview */}
          {voiceExpanded ? (
            <View
              style={[
                styles.menuListCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {/* Toggle Enable / Disable Voice */}
              <TouchableOpacity
                style={[styles.menuRow, { borderBottomWidth: 1, borderBottomColor: theme.border }]}
                onPress={() => {
                  const willDisable = settings.voiceEnabled;
                  triggerHaptic('selection');
                  dispatch(toggleVoiceEnabled());
                  if (willDisable) {
                    SpeechRecognitionService.stopSpeaking();
                    setPreviewingVoice(null);
                  }
                }}
                activeOpacity={0.78}
              >
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={[styles.menuRowTitle, { color: theme.text }]}>
                    Aktifkan suara Aiko
                  </Text>
                  <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                    {settings.voiceEnabled
                      ? 'Aiko membacakan balasan dengan suara'
                      : 'Suara dinonaktifkan, hanya tampilkan teks'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.togglePill,
                    { backgroundColor: settings.voiceEnabled ? '#2474EB' : theme.badgeBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.togglePillText,
                      { color: settings.voiceEnabled ? '#FFFFFF' : theme.badgeText },
                    ]}
                  >
                    {settings.voiceEnabled ? 'Aktif' : 'Mati'}
                  </Text>
                </View>
              </TouchableOpacity>

              {AIKO_VOICE_OPTIONS.map((opt, idx) => {
                const selected = opt.id === settings.voicePreset;
                const isLast = idx === AIKO_VOICE_OPTIONS.length - 1;
                const voiceDisabled = !settings.voiceEnabled;
                return (
                  <View
                    key={opt.id}
                    style={[
                      styles.voiceOptionRow,
                      voiceDisabled && { opacity: 0.45 },
                      !isLast && { borderBottomWidth: 1, borderBottomColor: theme.border },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.voiceOptionSelect}
                      onPress={() => {
                        triggerHaptic('selection');
                        dispatch(setVoicePreset(opt.id));
                      }}
                      disabled={voiceDisabled}
                      activeOpacity={0.78}
                    >
                      <View
                        style={[
                          styles.voiceRadio,
                          {
                            borderColor: selected ? theme.accent : theme.borderStrong,
                            backgroundColor: selected ? theme.accent : 'transparent',
                          },
                        ]}
                      >
                        {selected ? <Check size={11} color="#FFFFFF" strokeWidth={2.6} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.menuRowTitle, { color: theme.text }]}>{opt.label}</Text>
                        <Text style={[styles.menuRowSub, { color: theme.textMuted }]}>
                          {opt.subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.voicePreviewBtn, { backgroundColor: theme.accentSoft }]}
                      onPress={() => handlePreviewVoice(opt.id)}
                      disabled={voiceDisabled || previewingVoice !== null}
                      activeOpacity={0.8}
                    >
                      <Play size={11} color={theme.accent} fill={theme.accent} />
                      <Text style={[styles.voicePreviewText, { color: theme.accent }]}>
                        {previewingVoice === opt.id ? 'Memutar…' : 'Uji'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Expandable Full Google Drive Controls */}
          {driveExpanded ? (
            <View style={{ marginHorizontal: -16, marginTop: 4 }}>
              <GoogleDriveConnectionCard />
            </View>
          ) : null}

          {/* AI Autonomy & Timezone Preferences */}
          <AiPreferencesCard />

          {/* Local JSON Backup & Restore Actions */}
          <View
            style={[
              styles.backupCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.backupTitle, { color: theme.text }]}>Cadangan lokal (JSON)</Text>
            <Text style={[styles.backupSub, { color: theme.textMuted }]}>
              Ekspor atau pulihkan seluruh jadwal, tugas, ujian, dan catatan ke perangkatmu.
            </Text>
            <View style={styles.backupBtnsRow}>
              <TouchableOpacity
                style={[
                  styles.backupSecondaryBtn,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.borderStrong },
                ]}
                onPress={handleBackupNow}
                activeOpacity={0.8}
              >
                <Share2 size={14} color={theme.text} />
                <Text style={[styles.backupBtnText, { color: theme.text }]}>Cadangkan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.backupSecondaryBtn,
                  { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                ]}
                onPress={() => setIsRestoreModalVisible(true)}
                activeOpacity={0.8}
              >
                <RotateCcw size={14} color={theme.accent} />
                <Text style={[styles.backupBtnText, { color: theme.accent }]}>Pulihkan</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Logout Action inside Settings */}
          <TouchableOpacity
            style={[
              styles.logoutBtn,
              { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder, marginTop: 8 },
            ]}
            onPress={handleLogout}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun"
          >
            <LogOut size={16} color={theme.dangerText} />
            <Text style={[styles.logoutText, { color: theme.dangerText }]}>Keluar akun</Text>
          </TouchableOpacity>
        </ScrollView>

        <RestoreDataModal
          visible={isRestoreModalVisible}
          onClose={() => setIsRestoreModalVisible(false)}
        />
      </View>
    );
  }

  // =========================================================================
  // MAIN HUB VIEW: PROFIL
  // =========================================================================
  return (
    <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. CLEAR-WATER WAVE HEADER WITH INTERACTIVE WATER-DROPLET AIKO */}
        <WaterWaveHeader
          waveStart={theme.waveStart}
          waveEnd={theme.waveEnd}
          canvasColor={theme.canvas}
          paddingTop={topPadding}
          paddingBottom={s(44)}
          showRipples
          rippleAlign="center"
        >
          <View style={styles.hubWaveCenter}>
            <AikoLiveAvatar
              size={s(92)}
              onDark
              pose="senang"
              impulseNonce={aikoImpulse}
              actionClip="jumpSplash"
              onPress={() => {
                triggerHaptic('light');
                setAikoImpulse((n) => n + 1);
              }}
              accessibilityLabel="Ketuk Aiko untuk melompat"
            />
            <Text
              style={[styles.hubName, { fontSize: fs(19), marginTop: s(4) }]}
              numberOfLines={1}
            >
              {user.name || 'Teman Belajar'}
            </Text>
            <Text
              style={[styles.hubMeta, { fontSize: fs(12), marginTop: s(2) }]}
              numberOfLines={1}
            >
              @{effectiveUsername}
              {user.school ? ` · ${user.school}` : ''} · Lv. {user.currentLevel || 1}
            </Text>
          </View>
        </WaterWaveHeader>

        <View
          style={[
            styles.hubBody,
            layout.contentFrameStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              marginTop: -s(22),
              gap: s(16),
            },
          ]}
        >
          {authUser?.needsCredentials ? (
            <SecureCredentialsBanner onPress={() => setIsCompleteModalVisible(true)} />
          ) : null}

          {/* 2. QUIET 3-METRIC SUMMARY CARD WITH EXPLICIT UNITS (hari · sesi · tugas) */}
          <View
            style={[
              styles.metricsCard,
              {
                borderRadius: s(18),
                paddingVertical: s(14),
                paddingHorizontal: s(8),
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: theme.shadowColor,
              },
            ]}
          >
            <View style={styles.metricCol}>
              <View style={[styles.metricValRow, { gap: s(3) }]}>
                <Text style={[styles.metricNum, { color: theme.accent, fontSize: fs(19) }]}>
                  {user.streakDays || 0}
                </Text>
                <Text
                  style={[
                    styles.metricUnit,
                    { color: theme.textMuted, fontSize: fs(11.5), paddingBottom: s(2) },
                  ]}
                >
                  hari
                </Text>
              </View>
              <Text
                style={[
                  styles.metricLabel,
                  { color: theme.textSub, fontSize: fs(11.5), marginTop: s(2) },
                ]}
              >
                Streak
              </Text>
            </View>

            <View
              style={[
                styles.metricCol,
                {
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={[styles.metricValRow, { gap: s(3) }]}>
                <Text style={[styles.metricNum, { color: theme.text, fontSize: fs(19) }]}>
                  {focusSessionsCount}
                </Text>
                <Text
                  style={[
                    styles.metricUnit,
                    { color: theme.textMuted, fontSize: fs(11.5), paddingBottom: s(2) },
                  ]}
                >
                  sesi
                </Text>
              </View>
              <Text
                style={[
                  styles.metricLabel,
                  { color: theme.textSub, fontSize: fs(11.5), marginTop: s(2) },
                ]}
              >
                Fokus
              </Text>
            </View>

            <View style={styles.metricCol}>
              <View style={[styles.metricValRow, { gap: s(3) }]}>
                <Text style={[styles.metricNum, { color: theme.text, fontSize: fs(19) }]}>
                  {completedTasksCount}
                </Text>
                <Text
                  style={[
                    styles.metricUnit,
                    { color: theme.textMuted, fontSize: fs(11.5), paddingBottom: s(2) },
                  ]}
                >
                  tugas
                </Text>
              </View>
              <Text
                style={[
                  styles.metricLabel,
                  { color: theme.textSub, fontSize: fs(11.5), marginTop: s(2) },
                ]}
              >
                Tuntas
              </Text>
            </View>
          </View>

          {/* 3. MENU PROFIL (Bare Line Icons, Generous Spacing, Zero Repetitive Boxes) */}
          <View style={[styles.menuSection, { gap: s(8) }]}>
            <Text
              style={[styles.menuSectionLabel, { color: theme.textSub, fontSize: fs(12.5) }]}
            >
              Menu profil
            </Text>

            <View
              style={[
                styles.menuListCard,
                {
                  borderRadius: s(18),
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.menuRow,
                  {
                    paddingHorizontal: s(16),
                    paddingVertical: s(15),
                    gap: s(12),
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  setView('account');
                }}
                activeOpacity={0.78}
              >
                <View style={[styles.menuRowLeft, { gap: s(15) }]}>
                  <UserIcon size={s(19)} color={theme.accent} strokeWidth={1.75} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.menuRowTitle, { color: theme.text, fontSize: fs(14) }]}
                    >
                      Akun
                    </Text>
                    <Text
                      style={[
                        styles.menuRowSub,
                        { color: theme.textMuted, fontSize: fs(12), marginTop: s(2) },
                      ]}
                    >
                      Username, nama &amp; info profil
                    </Text>
                  </View>
                </View>
                <ChevronRight size={s(17)} color={theme.chevColor} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.menuRow,
                  {
                    paddingHorizontal: s(16),
                    paddingVertical: s(15),
                    gap: s(12),
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  setView('notifications');
                }}
                activeOpacity={0.78}
              >
                <View style={[styles.menuRowLeft, { gap: s(15) }]}>
                  <Bell size={s(19)} color={theme.textSub} strokeWidth={1.75} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.menuRowTitle, { color: theme.text, fontSize: fs(14) }]}
                    >
                      Notifikasi
                    </Text>
                    <Text
                      style={[
                        styles.menuRowSub,
                        { color: theme.textMuted, fontSize: fs(12), marginTop: s(2) },
                      ]}
                    >
                      {activeNotifsCount} pengingat aktif
                    </Text>
                  </View>
                </View>
                <ChevronRight size={s(17)} color={theme.chevColor} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.menuRow,
                  { paddingHorizontal: s(16), paddingVertical: s(15), gap: s(12) },
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  setView('settings');
                }}
                activeOpacity={0.78}
              >
                <View style={[styles.menuRowLeft, { gap: s(15) }]}>
                  <Settings size={s(19)} color={theme.textSub} strokeWidth={1.75} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.menuRowTitle, { color: theme.text, fontSize: fs(14) }]}
                    >
                      Pengaturan
                    </Text>
                    <Text
                      style={[
                        styles.menuRowSub,
                        { color: theme.textMuted, fontSize: fs(12), marginTop: s(2) },
                      ]}
                    >
                      Mode gelap, offline, Drive &amp; suara Aiko
                    </Text>
                  </View>
                </View>
                <ChevronRight size={s(17)} color={theme.chevColor} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 4. COMPACT STREAK MILESTONES */}
          <View style={[styles.menuSection, { gap: s(8) }]}>
            <View style={styles.badgesHeader}>
              <Text
                style={[styles.menuSectionLabel, { color: theme.textSub, fontSize: fs(12.5) }]}
              >
                Lencana streak
              </Text>
              <Text
                style={[styles.badgesCount, { color: theme.textMuted, fontSize: fs(11.5) }]}
              >
                {milestones.filter((m) => (user.streakDays || 0) >= m).length}/{milestones.length}
              </Text>
            </View>

            <View
              style={[
                styles.badgesRowCard,
                {
                  borderRadius: s(16),
                  padding: s(12),
                  gap: s(8),
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              {milestones.map((days) => {
                const unlocked = (user.streakDays || 0) >= days;
                return (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.badgeChip,
                      {
                        borderRadius: s(12),
                        paddingVertical: s(10),
                        backgroundColor: unlocked ? theme.accentSoft : theme.surfaceAlt,
                        borderColor: unlocked ? theme.borderActive : theme.border,
                      },
                    ]}
                    onPress={() =>
                      Alert.alert(
                        `Lencana ${days} Hari`,
                        unlocked
                          ? `Mantap! Kamu sudah menuntaskan target streak ${days} hari.`
                          : `Pertahankan belajar ${days} hari berturut-turut untuk membuka lencana ini.`
                      )
                    }
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.badgeNum,
                        {
                          color: unlocked ? theme.accent : theme.textMuted,
                          fontSize: fs(16),
                        },
                      ]}
                    >
                      {days}
                    </Text>
                    <Text
                      style={[
                        styles.badgeUnit,
                        { color: theme.textMuted, fontSize: fs(10.5), marginTop: s(1) },
                      ]}
                    >
                      hari
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>

      {authUser ? (
        <CompleteCredentialsModal
          visible={isCompleteModalVisible}
          userId={authUser.id}
          onSuccess={() => {
            setIsCompleteModalVisible(false);
            dispatch(updateNeedsCredentials(false));
            Alert.alert(
              'Kredensial Tersimpan',
              'Akunmu sekarang terlindungi dengan email dan kata sandi baru.',
              [{ text: 'OK', style: 'default' }]
            );
          }}
          onDismiss={() => setIsCompleteModalVisible(false)}
          canDismiss
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  hubWaveCenter: {
    alignItems: 'center',
  },
  hubName: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 4,
    letterSpacing: -0.2,
  },
  hubMeta: {
    fontSize: 12,
    color: '#D6ECFF',
    marginTop: 2,
  },
  hubBody: {
    paddingHorizontal: 20,
    marginTop: -22,
    gap: 16,
    zIndex: 5,
    elevation: 5,
  },
  metricsCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    flexDirection: 'row',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  metricNum: {
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  metricUnit: {
    fontSize: 11.5,
    fontWeight: '500',
    paddingBottom: 2,
    includeFontPadding: false,
  },
  metricLabel: {
    fontSize: 11.5,
    marginTop: 2,
  },
  menuSection: {
    gap: 8,
  },
  menuSectionLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    paddingHorizontal: 2,
  },
  menuListCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  menuRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  menuRowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  badgesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  badgesCount: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  badgesRowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    gap: 8,
  },
  badgeChip: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeNum: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  badgeUnit: {
    fontSize: 10.5,
    marginTop: 1,
  },
  logoutBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  subHeader: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 14,
  },
  subSectionHint: {
    fontSize: 12.5,
    paddingHorizontal: 2,
  },
  accountPreviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accountAikoBox: {
    width: 64,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountPreviewName: {
    fontSize: 15,
    fontWeight: '700',
  },
  accountPreviewMeta: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '500',
  },
  usernameWrap: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  atPrefix: {
    fontSize: 13.5,
    fontWeight: '600',
    marginRight: 3,
  },
  usernameInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  emailRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  emailValue: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  savePrimaryBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  togglePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  togglePillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  driveStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  voiceOptionRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  voiceOptionSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  voiceRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voicePreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  voicePreviewText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  backupCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  backupTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  backupSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  backupBtnsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  backupSecondaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  backupBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
