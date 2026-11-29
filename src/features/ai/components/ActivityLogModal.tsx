import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { History, RotateCcw, X, CheckCircle } from 'lucide-react-native';
import { AutonomousController } from '../services/autonomousController';

interface ActivityLogModalProps {
  visible: boolean;
  logs: any[];
  onRefresh: () => void;
  onClose: () => void;
}

export const ActivityLogModal: React.FC<ActivityLogModalProps> = ({
  visible,
  logs,
  onRefresh,
  onClose,
}) => {
  const handleUndo = async (logId: string) => {
    Alert.alert(
      'Batalkan Perubahan AI',
      'Apakah Anda ingin mengembalikan jadwal ini ke waktu sebelumnya? Perubahan manual Anda setelah waktu ini akan tetap dipertahankan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Batalkan (Undo)',
          style: 'destructive',
          onPress: async () => {
            const res = await AutonomousController.executeUndo(logId);
            if (res.ok) {
              onRefresh();
            } else {
              Alert.alert('Gagal Undo', res.error || 'Terjadi kesalahan.');
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <History size={20} color="#2563EB" />
            </View>
            <View style={styles.headerTitles}>
              <Text style={styles.title}>Riwayat Optimasi AI</Text>
              <Text style={styles.subtitle}>Daftar penyesuaian otomatis dengan opsi Undo</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.contentScroll} showsVerticalScrollIndicator={false}>
            {logs.length === 0 ? (
              <View style={styles.emptyBox}>
                <CheckCircle size={32} color="#16A34A" />
                <Text style={styles.emptyText}>Belum ada penyesuaian otomatis yang dilakukan.</Text>
              </View>
            ) : (
              logs.map((item) => (
                <View key={item.id} style={styles.logCard}>
                  <View style={styles.logTopRow}>
                    <Text style={styles.actionBadge}>
                      {item.action_type === 'ADJUST_SCHEDULE' ? 'Jadwal Diatur' : 'Deadline Diubah'}
                    </Text>
                    <Text style={styles.logTime}>
                      {new Date(item.created_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>

                  <Text style={styles.logEntity}>
                    Target: {item.entity_type === 'schedules' ? 'Jadwal Pelajaran' : 'Tugas'} #{item.entity_id}
                  </Text>

                  {item.is_undone === 1 ? (
                    <View style={styles.undonePill}>
                      <Text style={styles.undoneText}>Telah Dibatalkan (Undone)</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.undoBtn}
                      onPress={() => handleUndo(item.id)}
                      activeOpacity={0.7}
                    >
                      <RotateCcw size={14} color="#2563EB" />
                      <Text style={styles.undoBtnText}>Batalkan Perubahan (Undo)</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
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
  headerTitles: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  closeBtn: {
    padding: 6,
  },
  contentScroll: {
    marginVertical: 10,
  },
  emptyBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
  logCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  logTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  logTime: {
    fontSize: 11,
    color: '#94A3B8',
  },
  logEntity: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 8,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 10,
    gap: 6,
  },
  undoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
  },
  undonePill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  undoneText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
  },
});

