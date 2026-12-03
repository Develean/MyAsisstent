import React from 'react';
import { View, Text, StyleSheet, Switch } from 'react-native';
import { Wifi, WifiOff, Mic, PlusCircle } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '../../../store/store';
import {
  setManualOfflineMode,
  selectIsEffectiveOffline,
  selectOfflineReason,
} from '../../network/networkSlice';
import { NetworkMonitorService } from '../../network/services/networkMonitorService';
import { GoogleIntegrationService } from '../../auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../../storage/services/googleDriveSyncOrchestrator';
import { triggerHaptic } from '../../../shared/utils/haptics';

export const OfflineModeCard: React.FC = () => {
  const dispatch = useAppDispatch();
  const isDeviceOnline = useAppSelector((state) => state.network.isDeviceOnline);
  const manualOfflineMode = useAppSelector((state) => state.network.manualOfflineMode);
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const offlineReason = useAppSelector(selectOfflineReason);

  const handleToggleOfflineMode = async (nextValue: boolean) => {
    triggerHaptic('selection');
    dispatch(setManualOfflineMode(nextValue));
    await NetworkMonitorService.saveManualOfflinePreference(nextValue);

    // If user goes back online and device has internet, kick off Drive sync in background
    if (!nextValue && isDeviceOnline) {
      GoogleIntegrationService.getConnectionStatus()
        .then((conn) => {
          if (conn.isConnected) {
            GoogleDriveSyncOrchestrator.syncNow().catch(() => {});
          }
        })
        .catch(() => {});
    }
  };

  const pillConfig =
    offlineReason === 'no-internet'
      ? { label: 'Tanpa Internet', bg: '#FEE2E2', color: '#B91C1C' }
      : offlineReason === 'manual'
        ? { label: 'Mode Offline', bg: '#FEF3C7', color: '#92400E' }
        : { label: 'Online · AI Suara', bg: '#DCFCE7', color: '#166534' };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleLeft}>
          <View
            style={[
              styles.iconCircle,
              isEffectiveOffline ? styles.iconCircleOffline : styles.iconCircleOnline,
            ]}
          >
            {isEffectiveOffline ? (
              <WifiOff size={18} color="#B45309" />
            ) : (
              <Wifi size={18} color="#2563EB" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Pengaturan Mode Offline</Text>
            <Text style={styles.subtitle}>Atur koneksi AI Aiko & sinkronisasi cloud</Text>
          </View>
        </View>
        <View style={[styles.statusPill, { backgroundColor: pillConfig.bg }]}>
          <Text style={[styles.statusPillText, { color: pillConfig.color }]}>
            {pillConfig.label}
          </Text>
        </View>
      </View>

      <View style={styles.toggleRow}>
        <View style={styles.toggleTextCol}>
          <Text style={styles.toggleLabel}>Gunakan Aplikasi Secara Offline</Text>
          <Text style={styles.toggleHint}>
            {offlineReason === 'no-internet'
              ? 'Internet sedang terputus. Mikrofon AI Aiko tidak aktif, namun semua menu manual tetap berjalan 100% lokal.'
              : manualOfflineMode
                ? 'Mode Offline aktif. Fitur suara AI Aiko & sync cloud dijeda; gunakan menu Tambah/Edit/Hapus di tiap halaman.'
                : 'Saat online, mikrofon Push-to-Talk Aiko aktif dan seluruh menu manual juga tetap bisa dipakai.'}
          </Text>
        </View>
        <Switch
          value={manualOfflineMode}
          onValueChange={handleToggleOfflineMode}
          trackColor={{ false: '#CBD5E1', true: '#F59E0B' }}
          thumbColor="#FFFFFF"
          accessibilityLabel="Aktifkan Mode Offline"
        />
      </View>

      <View
        style={[
          styles.modeNoticeBox,
          isEffectiveOffline ? styles.modeNoticeOffline : styles.modeNoticeOnline,
        ]}
      >
        {isEffectiveOffline ? (
          <PlusCircle size={15} color="#B45309" />
        ) : (
          <Mic size={15} color="#2563EB" />
        )}
        <Text
          style={[
            styles.modeNoticeText,
            { color: isEffectiveOffline ? '#92400E' : '#1E40AF' },
          ]}
        >
          {isEffectiveOffline
            ? 'Mode Offline: Mikrofon Push-to-Talk Aiko nonaktif. Kelola jadwal, tugas & ujian lewat tombol manual di tiap menu.'
            : 'Mode Online: Tahan ikon mikrofon di tengah untuk bicara ke Aiko, atau kelola manual lewat tiap menu.'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 14,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#EBF0F7',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  titleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleOnline: {
    backgroundColor: '#EFF6FF',
  },
  iconCircleOffline: {
    backgroundColor: '#FEF3C7',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F1B33',
  },
  subtitle: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  toggleTextCol: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F1B33',
  },
  toggleHint: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 2,
  },
  modeNoticeBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  modeNoticeOnline: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  modeNoticeOffline: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  modeNoticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
});

