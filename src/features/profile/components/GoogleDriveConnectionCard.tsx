import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Cloud, CheckCircle2, AlertCircle, RefreshCw, Unlink } from 'lucide-react-native';
import { useAppDispatch } from '../../../store/store';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { setUserProfile } from '../../user/userSlice';
import { setSubjects, setSchedules, setExams } from '../../schedule/scheduleSlice';
import { setTasks } from '../../tasks/taskSlice';
import { setNotes } from '../../notes/noteSlice';
import { LocalDataRepository } from '../../../db/repository';
import {
  GoogleIntegrationService,
  GoogleConnectionStatus,
} from '../../auth/services/googleIntegrationService';
import { GoogleOAuthFlow } from '../../auth/services/googleOAuthFlow';
import { GoogleDriveSyncOrchestrator } from '../../storage/services/googleDriveSyncOrchestrator';
import { OfflineSyncQueueService } from '../../network/services/offlineSyncQueue';

export const GoogleDriveConnectionCard: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const [status, setStatus] = useState<GoogleConnectionStatus>({ isConnected: false });
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const refreshStatus = useCallback(async () => {
    const s = await GoogleIntegrationService.getConnectionStatus();
    setStatus(s);
    setPendingCount(OfflineSyncQueueService.getPendingCount());
  }, []);

  const hydrateReduxFromSqlite = useCallback(() => {
    const profile = LocalDataRepository.loadUserProfile();
    if (profile) dispatch(setUserProfile(profile));
    dispatch(setSubjects(LocalDataRepository.loadSubjects()));
    dispatch(setSchedules(LocalDataRepository.loadSchedules()));
    dispatch(setTasks(LocalDataRepository.loadTasks()));
    dispatch(setExams(LocalDataRepository.loadExams()));
    dispatch(setNotes(LocalDataRepository.loadNotes()));
  }, [dispatch]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const handleSyncNow = async (options?: { forceMerge?: boolean; preferRemoteOnly?: boolean }) => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await GoogleDriveSyncOrchestrator.syncNow(options);
      if (res.needsReconciliation) {
        Alert.alert(
          'Rekonsiliasi Data (>30 Hari Offline)',
          'Perangkat ini tidak tersinkronisasi lebih dari 30 hari. Untuk mencegah data yang sudah dihapus muncul kembali, pilih metode sinkronisasi:',
          [
            { text: 'Batal', style: 'cancel' },
            {
              text: 'Gunakan Data Cloud Drive',
              onPress: () => handleSyncNow({ preferRemoteOnly: true }),
            },
            {
              text: 'Gabungkan Data Lokal',
              onPress: () => handleSyncNow({ forceMerge: true }),
            },
          ]
        );
        return;
      }

      if (!res.ok) {
        Alert.alert(
          res.needsReconnect ? 'Sesi Google Kedaluwarsa' : 'Sinkronisasi Gagal',
          res.error || 'Tidak dapat menyinkronkan ke Google Drive saat ini.'
        );
        await refreshStatus();
        return;
      }

      hydrateReduxFromSqlite();
      await refreshStatus();
      Alert.alert(
        'Sinkronisasi Berhasil',
        res.hadRemoteData
          ? 'Data lokal dan Google Drive pribadimu telah digabungkan secara aman.'
          : 'Cadangan awal berhasil disimpan ke folder khusus Google Drive pribadimu.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleConnect = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const oauthRes = await GoogleOAuthFlow.signInWithGoogle();
      if (oauthRes.cancelled || oauthRes.redirecting) return;

      if (!oauthRes.ok) {
        Alert.alert('Gagal Menghubungkan Google', oauthRes.error || 'Silakan coba lagi.');
        return;
      }

      if (!oauthRes.hasDriveAccess) {
        Alert.alert(
          'Izin Google Drive Belum Aktif',
          'Akun Google terhubung, namun akses penyimpanan Google Drive tidak diberikan. Silakan coba lagi dan setujui izin Drive.'
        );
        return;
      }

      await refreshStatus();
      await handleSyncNow({ forceMerge: true });
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    const unSynced = OfflineSyncQueueService.getPendingCount();
    if (unSynced > 0) {
      Alert.alert(
        'Data Belum Tersinkronkan',
        `Terdapat ${unSynced} perubahan lokal yang belum tersimpan ke Google Drive Anda. Jika diputuskan sekarang, data lokal tetap ada di HP ini namun tidak tersinkron ke cloud sampai dihubungkan kembali.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Tetap Putuskan',
            style: 'destructive',
            onPress: async () => {
              setLoading(true);
              await GoogleIntegrationService.disconnect();
              await refreshStatus();
              setLoading(false);
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Putuskan Google Drive & AI',
        'Fitur sinkronisasi cloud Google Drive dan AI scheduler akan dijeda. Akun lokal Anda tetap aman.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Putuskan',
            style: 'destructive',
            onPress: async () => {
              setLoading(true);
              await GoogleIntegrationService.disconnect();
              await refreshStatus();
              setLoading(false);
            },
          },
        ]
      );
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconCircle, { backgroundColor: theme.accentSoft }]}>
          <Cloud size={20} color={theme.accent} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: theme.text }]}>Google Drive &amp; Cloud AI</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {status.isConnected
              ? status.accountEmail
              : 'Simpan datamu otomatis di Google Drive pribadi'}
          </Text>
        </View>
        <View
          style={[
            styles.badge,
            { backgroundColor: status.isConnected ? theme.doneBg : theme.surfaceAlt },
          ]}
        >
          {status.isConnected ? (
            <CheckCircle2 size={12} color={theme.doneText} />
          ) : (
            <AlertCircle size={12} color={theme.textMuted} />
          )}
          <Text
            style={[
              styles.badgeText,
              { color: status.isConnected ? theme.doneText : theme.textMuted },
            ]}
          >
            {status.isConnected ? 'Aktif' : 'Nonaktif'}
          </Text>
        </View>
      </View>

      {status.isConnected && (
        <View style={[styles.detailsBox, { backgroundColor: theme.canvas }]}>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: theme.textMuted }]}>Storage Pribadi:</Text>
            <Text style={[styles.detailValue, { color: theme.text }]}>Google Drive (appDataFolder)</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: theme.textMuted }]}>Antrean Sinkronisasi:</Text>
            <Text
              style={[
                styles.detailValue,
                { color: pendingCount > 0 ? theme.warnText : theme.doneText },
              ]}
            >
              {pendingCount === 0 ? 'Semua tersinkron' : `${pendingCount} item menunggu`}
            </Text>
          </View>
          {status.lastSyncAt && (
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: theme.textMuted }]}>Terakhir Sinkron:</Text>
              <Text style={[styles.detailValue, { color: theme.text }]}>
                {new Date(status.lastSyncAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.actionRow}>
        {status.isConnected ? (
          <View style={styles.connectedActionsRow}>
            <TouchableOpacity
              style={styles.syncNowButton}
              onPress={() => handleSyncNow()}
              disabled={syncing || loading}
              activeOpacity={0.8}
            >
              {syncing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <RefreshCw size={15} color="#FFFFFF" />
                  <Text style={styles.syncNowButtonText}>Sinkronkan</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.disconnectButton,
                { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
              ]}
              onPress={handleDisconnect}
              disabled={loading || syncing}
              activeOpacity={0.7}
            >
              {loading ? (
                <ActivityIndicator size="small" color={theme.dangerText} />
              ) : (
                <>
                  <Unlink size={15} color={theme.dangerText} />
                  <Text style={[styles.disconnectButtonText, { color: theme.dangerText }]}>Putuskan</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.connectButton}
            onPress={handleConnect}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Cloud size={16} color="#FFFFFF" />
                <Text style={styles.connectButtonText}>Hubungkan Akun Google</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  badgeConnected: {
    backgroundColor: '#DCFCE7',
  },
  badgeDisconnected: {
    backgroundColor: '#F1F5F9',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeTextConnected: {
    color: '#15803D',
  },
  badgeTextDisconnected: {
    color: '#64748B',
  },
  detailsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  detailValueSuccess: {
    color: '#16A34A',
  },
  detailValueWarning: {
    color: '#D97706',
  },
  actionRow: {
    marginTop: 14,
  },
  connectedActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  syncNowButton: {
    flex: 1.3,
    flexDirection: 'row',
    backgroundColor: '#2563EB',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  syncNowButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  connectButton: {
    flexDirection: 'row',
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  connectButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  disconnectButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  disconnectButtonText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
});
