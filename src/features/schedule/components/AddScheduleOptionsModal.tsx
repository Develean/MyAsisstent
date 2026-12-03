import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import { X, BookOpen, Calendar, FileText, ChevronRight } from 'lucide-react-native';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface AddScheduleOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectAddSubject: () => void;
  onSelectAddExam: () => void;
  onSelectAddNote: () => void;
}

export const AddScheduleOptionsModal: React.FC<AddScheduleOptionsModalProps> = ({
  visible,
  onClose,
  onSelectAddSubject,
  onSelectAddExam,
  onSelectAddNote,
}) => {
  const theme = useAppTheme();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.overlay, { backgroundColor: theme.overlayBg }]}>
          <TouchableWithoutFeedback>
            <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
              <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />

              <View style={styles.header}>
                <View>
                  <Text style={[styles.modalTitle, { color: theme.text }]}>Tambah ke jadwal</Text>
                  <Text style={[styles.modalSubtitle, { color: theme.textMuted }]}>
                    Pilih item yang ingin ditambahkan
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={17} color={theme.textSub} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.canvas, borderColor: theme.border }]}
                onPress={() => {
                  triggerHaptic('selection');
                  onClose();
                  onSelectAddSubject();
                }}
                activeOpacity={0.78}
              >
                <BookOpen size={20} color={theme.accent} strokeWidth={1.8} />
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>Jadwal mata pelajaran</Text>
                  <Text style={[styles.optionDesc, { color: theme.textMuted }]}>
                    Atur jam mapel baru, ruangan, dan pengajar
                  </Text>
                </View>
                <ChevronRight size={17} color={theme.chevColor} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.canvas, borderColor: theme.border }]}
                onPress={() => {
                  triggerHaptic('selection');
                  onClose();
                  onSelectAddExam();
                }}
                activeOpacity={0.78}
              >
                <Calendar size={20} color={theme.cyan} strokeWidth={1.8} />
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>Jadwal ujian (PTS / PAS)</Text>
                  <Text style={[styles.optionDesc, { color: theme.textMuted }]}>
                    Target evaluasi dengan hitung mundur H-X &amp; pengingat
                  </Text>
                </View>
                <ChevronRight size={17} color={theme.chevColor} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.canvas, borderColor: theme.border }]}
                onPress={() => {
                  triggerHaptic('selection');
                  onClose();
                  onSelectAddNote();
                }}
                activeOpacity={0.78}
              >
                <FileText size={20} color={theme.doneText} strokeWidth={1.8} />
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>Catatan pelajaran</Text>
                  <Text style={[styles.optionDesc, { color: theme.textMuted }]}>
                    Simpan rumus penting, rangkuman, atau materi kelas
                  </Text>
                </View>
                <ChevronRight size={17} color={theme.chevColor} />
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
    borderWidth: 1,
    gap: 14,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
});
