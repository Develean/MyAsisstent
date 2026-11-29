import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { Sparkles, Check, X } from 'lucide-react-native';

interface PendingProposalModalProps {
  visible: boolean;
  proposal: any | null;
  onApply: () => void;
  onReject: () => void;
  onClose: () => void;
}

export const PendingProposalModal: React.FC<PendingProposalModalProps> = ({
  visible,
  proposal,
  onApply,
  onReject,
  onClose,
}) => {
  if (!proposal) return null;

  const operations = typeof proposal.diff_payload === 'string'
    ? JSON.parse(proposal.diff_payload)
    : proposal.diff_payload || [];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Sparkles size={20} color="#2563EB" />
            </View>
            <View style={styles.headerTitles}>
              <Text style={styles.title}>Usulan Optimasi AI</Text>
              <Text style={styles.subtitle}>Deteksi bentrok jadwal otomatis</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.contentScroll} showsVerticalScrollIndicator={false}>
            <View style={styles.reasoningBox}>
              <Text style={styles.reasoningText}>{proposal.reasoning}</Text>
            </View>

            <Text style={styles.opsHeader}>Penyesuaian yang Disarankan ({operations.length}):</Text>

            {operations.map((op: any, index: number) => (
              <View key={index} style={styles.opCard}>
                <Text style={styles.opAction}>
                  {op.action === 'ADJUST_SCHEDULE' ? 'Geser Jadwal' : 'Ubah Deadline Tugas'} #{op.entityId}
                </Text>
                {op.newValues?.startTime && (
                  <Text style={styles.opDetail}>
                    Waktu Baru: <Text style={styles.bold}>{op.newValues.startTime} - {op.newValues.endTime}</Text>
                  </Text>
                )}
                {op.newValues?.deadlineDate && (
                  <Text style={styles.opDetail}>
                    Deadline Baru: <Text style={styles.bold}>{op.newValues.deadlineDate}</Text>
                  </Text>
                )}
              </View>
            ))}
          </ScrollView>

          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.rejectBtn} onPress={onReject} activeOpacity={0.7}>
              <X size={16} color="#DC2626" />
              <Text style={styles.rejectBtnText}>Tolak</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyBtn} onPress={onApply} activeOpacity={0.8}>
              <Check size={16} color="#FFFFFF" />
              <Text style={styles.applyBtnText}>Terapkan</Text>
            </TouchableOpacity>
          </View>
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
  reasoningBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: '#2563EB',
    marginBottom: 16,
  },
  reasoningText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  opsHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  opCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  opAction: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  opDetail: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },
  bold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 6,
  },
  rejectBtnText: {
    color: '#DC2626',
    fontWeight: '600',
    fontSize: 13,
  },
  applyBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 6,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});

