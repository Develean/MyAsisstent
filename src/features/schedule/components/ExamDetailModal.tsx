import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../../store/store';
import { ExamWithSubject, deleteExam, updateExam } from '../scheduleSlice';
import { LocalDataRepository } from '../../../db/repository';
import {
  formatIndonesianFullDate,
  isValidDateString,
  calculateDaysLeft,
} from '../../../shared/utils/dateUtils';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { getExamUrgencyConfig } from '../../../shared/utils/examUrgency';
import { useAppTheme } from '../../../shared/theme/appTheme';
import {
  X,
  Calendar,
  Trash2,
  Play,
  Pencil,
  Check,
} from 'lucide-react-native';

interface ExamDetailModalProps {
  exam: ExamWithSubject | null;
  visible: boolean;
  onClose: () => void;
  onStartFocus?: () => void;
}

export const ExamDetailModal: React.FC<ExamDetailModalProps> = ({
  exam,
  visible,
  onClose,
  onStartFocus,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const exams = useAppSelector((state) => state.schedule.exams);
  const liveExam = exam ? exams.find((e) => e.id === exam.id) || exam : null;
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [editError, setEditError] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');

  useEffect(() => {
    if (liveExam && visible) {
      setIsEditing(false);
      setIsConfirmingDelete(false);
      setEditError('');
      setEditTitle(liveExam.title);
      setEditDate(liveExam.examDate);
    }
  }, [liveExam?.id, visible]);

  if (!liveExam) return null;

  const isPassed = liveExam.daysLeft < 0;
  const urgencyConfig = !isPassed ? getExamUrgencyConfig(liveExam.daysLeft) : null;

  const handleSaveEdit = () => {
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setEditError('Judul ujian tidak boleh kosong.');
      return;
    }
    if (!isValidDateString(editDate.trim())) {
      setEditError('Gunakan format YYYY-MM-DD (mis. 2026-12-10).');
      return;
    }
    setEditError('');
    const nextDate = editDate.trim();
    const updated: ExamWithSubject = {
      ...liveExam,
      title: cleanTitle.slice(0, 100),
      examDate: nextDate,
      daysLeft: calculateDaysLeft(nextDate),
    };
    triggerHaptic('success');
    dispatch(updateExam(updated));
    LocalDataRepository.saveExam(updated, 'user');
    setIsEditing(false);
    onClose();
  };

  const handleConfirmDelete = () => {
    triggerHaptic('medium');
    dispatch(deleteExam(liveExam.id));
    LocalDataRepository.deleteExam(liveExam.id, 'user');
    setIsConfirmingDelete(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlayBg }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup modal ujian"
        />
        <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
          <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />

          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.headerEyebrow, { color: theme.accent }]}>
              Ujian terdekat
            </Text>
            <View style={styles.headerRight}>
              <TouchableOpacity
                onPress={() => {
                  setIsConfirmingDelete(false);
                  setEditError('');
                  setIsEditing((prev) => !prev);
                }}
                style={[styles.editBtnSmall, { backgroundColor: theme.accentSoft }]}
                accessibilityLabel="Edit ujian"
              >
                <Pencil size={13} color={theme.accent} />
                <Text style={[styles.editBtnSmallText, { color: theme.accent }]}>
                  {isEditing ? 'Batal' : 'Edit'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={17} color={theme.textSub} />
              </TouchableOpacity>
            </View>
          </View>

          {isEditing ? (
            <View style={{ gap: 10 }}>
              {editError ? (
                <Text style={[styles.errorText, { color: theme.dangerText }]}>{editError}</Text>
              ) : null}
                  <Text style={[styles.editLabel, { color: theme.textMuted }]}>Judul ujian</Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                    ]}
                    value={editTitle}
                    onChangeText={setEditTitle}
                    placeholder="Mis. UTS Fisika"
                    placeholderTextColor={theme.textMuted}
                  />
                  <Text style={[styles.editLabel, { color: theme.textMuted }]}>
                    Tanggal ujian (YYYY-MM-DD)
                  </Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                    ]}
                    value={editDate}
                    onChangeText={setEditDate}
                    placeholder="2026-12-10"
                    placeholderTextColor={theme.textMuted}
                  />
                  <TouchableOpacity
                    style={[styles.saveEditBtn, { backgroundColor: theme.ctaBg }]}
                    onPress={handleSaveEdit}
                    activeOpacity={0.85}
                  >
                    <Check size={16} color={theme.ctaText} strokeWidth={2.5} />
                    <Text style={[styles.focusBtnText, { color: theme.ctaText }]}>
                      Simpan perubahan
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <Text style={[styles.examTitle, { color: theme.text }]}>{liveExam.title}</Text>
                  {liveExam.subject ? (
                    <View style={[styles.subjectBadge, { backgroundColor: theme.surfaceAlt }]}>
                      <View
                        style={[
                          styles.subjectDot,
                          { backgroundColor: theme.accent },
                        ]}
                      />
                      <Text style={[styles.subjectText, { color: theme.textSub }]}>
                        {liveExam.subject.name}
                      </Text>
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.dateCard,
                      { backgroundColor: theme.canvas, borderColor: theme.border },
                    ]}
                  >
                    <View style={styles.dateRow}>
                      <Calendar size={16} color={theme.accent} />
                      <Text style={[styles.dateText, { color: theme.text }]}>
                        {formatIndonesianFullDate(liveExam.examDate)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.countdownPill,
                        { backgroundColor: isPassed ? theme.surfaceAlt : theme.accentSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.countdownText,
                          { color: isPassed ? theme.textMuted : theme.accent },
                        ]}
                      >
                        {isPassed
                          ? 'Telah lewat'
                          : urgencyConfig
                            ? urgencyConfig.urgencyLabel
                            : `H-${liveExam.daysLeft}`}
                      </Text>
                    </View>
                  </View>

                  {isConfirmingDelete ? (
                    <View
                      style={[
                        styles.confirmDeleteBox,
                        { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                      ]}
                    >
                      <Text style={[styles.confirmDeleteTitle, { color: theme.dangerText }]}>
                        Hapus jadwal ujian "{liveExam.title}"?
                      </Text>
                      <View style={styles.confirmActionsRow}>
                        <TouchableOpacity
                          style={[
                            styles.confirmCancelBtn,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}
                          onPress={() => setIsConfirmingDelete(false)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.confirmCancelText, { color: theme.textSub }]}>
                            Batal
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.confirmDangerBtn, { backgroundColor: theme.dangerText }]}
                          onPress={handleConfirmDelete}
                          activeOpacity={0.85}
                        >
                          <Trash2 size={15} color="#FFFFFF" />
                          <Text style={styles.confirmDangerText}>Ya, Hapus</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.actionsRow}>
                      {onStartFocus && !isPassed ? (
                        <TouchableOpacity
                          style={[styles.focusBtn, { backgroundColor: theme.ctaBg }]}
                          onPress={() => {
                            triggerHaptic('medium');
                            onClose();
                            onStartFocus();
                          }}
                          activeOpacity={0.85}
                        >
                          <Play size={15} color={theme.ctaText} fill={theme.ctaText} />
                          <Text style={[styles.focusBtnText, { color: theme.ctaText }]}>Riview</Text>
                        </TouchableOpacity>
                      ) : null}

                      <TouchableOpacity
                        style={[
                          styles.deleteBtn,
                          { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                          (isPassed || !onStartFocus) && { flex: 1 },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          setIsConfirmingDelete(true);
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus jadwal ujian"
                      >
                        <Trash2 size={15} color={theme.dangerText} />
                        <Text style={[styles.deleteBtnText, { color: theme.dangerText }]}>Hapus</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
        </View>
      </View>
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
    paddingBottom: Platform.OS === 'ios' ? 34 : 22,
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
    marginBottom: 10,
  },
  headerEyebrow: {
    fontSize: 12,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  editBtnSmallText: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    marginBottom: 8,
  },
  subjectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    marginBottom: 14,
    gap: 6,
  },
  subjectDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  subjectText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dateText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  countdownPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
  },
  countdownText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  focusBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  focusBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  deleteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  editLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '500',
  },
  saveEditBtn: {
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  confirmDeleteBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  confirmDeleteTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  confirmActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  confirmDangerBtn: {
    flex: 1.3,
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmDangerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
