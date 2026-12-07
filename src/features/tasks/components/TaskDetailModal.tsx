import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../../store/store';
import { useAppTheme } from '../../../shared/theme/appTheme';
import {
  TaskWithSubtasks,
  toggleSubtaskCompletion,
  toggleTaskCompletion,
  updateTask,
  addSubtask,
  setTaskSubtasks,
  deleteSubtask,
  autoBreakdownTask,
  deleteTask,
} from '../taskSlice';
import { autoGenerateSubtasks } from '../subtaskEngine';
import { setActiveTask } from '../../focus/focusSlice';
import { addExp, recordDailyActivity } from '../../user/userSlice';
import { LocalDataRepository } from '../../../db/repository';
import { LocalNotificationService } from '../../../shared/notifications/notificationService';
import {
  X,
  Plus,
  Trash2,
  Sparkles,
  Clock,
  Play,
  MapPin,
  Pencil,
  Check,
} from 'lucide-react-native';
import { AnimatedCheckbox } from '../../../shared/components/AnimatedCheckbox';
import { ActionFeedbackToast, ToastType } from '../../../shared/components/ActionFeedbackToast';
import { formatDeadlineDisplay, getCustomDeadlineISO } from '../../../shared/utils/dateUtils';
import { generateId } from '../../../shared/utils/idGenerator';
import { triggerHaptic } from '../../../shared/utils/haptics';

interface TaskDetailModalProps {
  task: TaskWithSubtasks | null;
  visible: boolean;
  onClose: () => void;
  onStartFocus?: (taskId: number) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  visible,
  onClose,
  onStartFocus,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const subjects = useAppSelector((state) => state.schedule.subjects);
  const allTasks = useAppSelector((state) => state.tasks.tasks);
  const liveTask = task ? allTasks.find((t) => t.id === task.id) || task : null;
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [isPickingDeadline, setIsPickingDeadline] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [editError, setEditError] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<'low' | 'normal' | 'urgent'>('normal');

  React.useEffect(() => {
    if (liveTask && visible) {
      setIsEditingTask(false);
      setIsPickingDeadline(false);
      setIsConfirmingDelete(false);
      setEditError('');
      setEditTitle(liveTask.title);
      setEditPriority(
        liveTask.priority === 'urgent' || liveTask.priority === 'low' ? liveTask.priority : 'normal'
      );
    }
  }, [liveTask?.id, visible]);

  // Toast Action Feedback State
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    subMessage?: string;
    type: ToastType;
  }>({
    visible: false,
    message: '',
    subMessage: '',
    type: 'success',
  });

  const showToast = (message: string, subMessage?: string, type: ToastType = 'success') => {
    setToast({ visible: true, message, subMessage, type });
  };

  if (!liveTask) return null;

  const linkedSubject = liveTask.subjectId
    ? subjects.find((s) => s.id === liveTask.subjectId) || null
    : null;

  const totalSubtasks = liveTask.subtasks.length;
  const completedSubtasks = liveTask.subtasks.filter((s) => s.isCompleted).length;
  const progressPercent = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : liveTask.isCompleted ? 100 : 0;

  const handleToggleMainTask = () => {
    const willComplete = !liveTask.isCompleted;
    if (willComplete) {
      triggerHaptic('success');
    } else {
      triggerHaptic('light');
    }
    dispatch(toggleTaskCompletion(liveTask.id));
    const updated = {
      ...liveTask,
      isCompleted: willComplete,
      subtasks: liveTask.subtasks.map((s) => ({ ...s, isCompleted: willComplete })),
    };
    LocalDataRepository.saveTask(updated);

    if (willComplete) {
      dispatch(addExp(20));
      dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(20);
      showToast('Tugas Tuntas!', '+20 EXP berhasil didapatkan', 'exp');
    } else {
      showToast('Status Tugas Diperbarui', 'Tugas dikembalikan ke antrean aktif', 'info');
    }
  };

  const handleToggleSubtask = (subId: number, currentCompleted: boolean) => {
    if (!currentCompleted) {
      triggerHaptic('success');
    } else {
      triggerHaptic('light');
    }
    dispatch(toggleSubtaskCompletion({ taskId: liveTask.id, subtaskId: subId }));
    LocalDataRepository.updateSubtaskCompletion(subId, !currentCompleted);

    if (!currentCompleted) {
      dispatch(addExp(5));
      dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(5);
      showToast('Langkah Mini Selesai!', '+5 EXP ditambahkan', 'exp');
    } else {
      showToast('Subtask Diperbarui', 'Subtask dikembalikan', 'info');
    }
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    triggerHaptic('medium');
    const title = newSubtaskTitle.trim();
    const subtaskId = generateId();
    const newSubtask = {
      id: subtaskId,
      taskId: liveTask.id,
      title,
      isCompleted: false,
      orderIdx: liveTask.subtasks.length,
    };
    dispatch(addSubtask({ taskId: liveTask.id, title, id: subtaskId }));
    LocalDataRepository.saveSubtask(newSubtask);
    showToast('Langkah Ditambahkan', title, 'info');
    setNewSubtaskTitle('');
  };

  const handleAutoBreakdown = () => {
    triggerHaptic('medium');
    const generated = autoGenerateSubtasks(liveTask.title);
    const newSubtasks = generated.map((g) => ({
      id: generateId(),
      taskId: liveTask.id,
      title: g.title,
      isCompleted: false,
      orderIdx: g.orderIdx,
    }));
    dispatch(setTaskSubtasks({ taskId: liveTask.id, subtasks: newSubtasks }));
    LocalDataRepository.saveTask({
      ...liveTask,
      subtasks: newSubtasks,
      isCompleted: false,
    });
    showToast('Langkah Mini Dibuat', 'Tugas dipecah otomatis jadi 3 langkah', 'success');
  };

  const handleDeleteSubtask = (subId: number) => {
    dispatch(deleteSubtask({ taskId: liveTask.id, subtaskId: subId }));
    LocalDataRepository.deleteSubtask(subId);
    showToast('Subtask Dihapus', 'Langkah pengerjaan telah dihapus', 'info');
  };

  const handleStartFocus = () => {
    dispatch(setActiveTask({ taskId: liveTask.id }));
    onClose();
    if (onStartFocus) onStartFocus(liveTask.id);
  };

  const handleChangeDeadline = () => {
    triggerHaptic('light');
    setIsPickingDeadline((prev) => !prev);
  };

  const applyNewDeadline = (daysOffset: number) => {
    triggerHaptic('selection');
    const newDeadlineISO = getCustomDeadlineISO(daysOffset, 23, 59);
    const updated = {
      ...liveTask,
      deadlineDate: newDeadlineISO,
    };
    dispatch(updateTask(updated));
    LocalDataRepository.saveTask(updated);

    LocalNotificationService.scheduleTaskDeadlineReminder(
      liveTask.id,
      liveTask.title,
      newDeadlineISO
    );
    setIsPickingDeadline(false);
    showToast('Tenggat Diperbarui', `Batas waktu diubah ke ${formatDeadlineDisplay(newDeadlineISO)}`, 'info');
  };

  const handleSaveTaskEdit = () => {
    const clean = editTitle.trim();
    if (!clean) {
      setEditError('Judul tugas tidak boleh kosong.');
      return;
    }
    setEditError('');
    triggerHaptic('success');
    const updated = {
      ...liveTask,
      title: clean.slice(0, 120),
      priority: editPriority,
    };
    dispatch(updateTask(updated));
    LocalDataRepository.saveTask(updated, 'user');
    setIsEditingTask(false);
    showToast('Tugas Diperbarui', updated.title, 'success');
  };

  const handleConfirmDelete = () => {
    triggerHaptic('medium');
    dispatch(deleteTask(liveTask.id));
    LocalDataRepository.deleteTask(liveTask.id, 'user');
    setIsConfirmingDelete(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlayBg }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup modal tugas"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalContent, { backgroundColor: theme.surface }]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.priorityBadge,
                  {
                    backgroundColor:
                      liveTask.priority === 'urgent' ? theme.dangerBg : theme.surfaceAlt,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.priorityText,
                    {
                      color: liveTask.priority === 'urgent' ? theme.dangerText : theme.textSub,
                    },
                  ]}
                >
                  {liveTask.priority === 'urgent' ? 'Penting' : 'Normal'}
                </Text>
              </View>
              {liveTask.deadlineDate ? (
                <TouchableOpacity
                  style={[
                    styles.deadlineContainer,
                    { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                  ]}
                  onPress={handleChangeDeadline}
                  activeOpacity={0.75}
                  accessibilityLabel="Ubah tenggat waktu"
                >
                  <Clock size={12} color={theme.accent} />
                  <Text style={[styles.deadlineText, { color: theme.accentSoftText }]}>
                    {formatDeadlineDisplay(liveTask.deadlineDate)}
                  </Text>
                  <Text style={[styles.deadlineChangeHint, { color: theme.accent }]}>Ubah</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => {
                  setIsConfirmingDelete(false);
                  setEditError('');
                  setIsEditingTask((prev) => !prev);
                }}
                style={[
                  styles.editTaskHeaderBtn,
                  { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                ]}
                accessibilityLabel="Edit tugas"
              >
                <Pencil size={13} color={theme.accent} />
                <Text style={[styles.editTaskHeaderBtnText, { color: theme.accent }]}>
                  {isEditingTask ? 'Batal' : 'Edit'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
              >
                <X size={18} color={theme.textSub} />
              </TouchableOpacity>
            </View>
          </View>

          {isPickingDeadline ? (
            <View
              style={[
                styles.deadlinePickerRow,
                { backgroundColor: theme.canvas, borderColor: theme.border },
              ]}
            >
              {[
                { label: 'Hari Ini', days: 0 },
                { label: 'Besok', days: 1 },
                { label: '3 Hari', days: 3 },
                { label: '1 Minggu', days: 7 },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.days}
                  style={[
                    styles.deadlineChipBtn,
                    { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                  ]}
                  onPress={() => applyNewDeadline(opt.days)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.deadlineChipText, { color: theme.accent }]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {isEditingTask ? (
            <View
              style={[
                styles.editTaskCard,
                { backgroundColor: theme.canvas, borderColor: theme.border },
              ]}
            >
              {editError ? (
                <Text style={[styles.editErrorText, { color: theme.dangerText }]}>{editError}</Text>
              ) : null}
                  <TextInput
                    style={[
                      styles.subtaskInput,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.borderStrong,
                        color: theme.text,
                      },
                    ]}
                    value={editTitle}
                    onChangeText={setEditTitle}
                    placeholder="Judul tugas…"
                    placeholderTextColor={theme.textMuted}
                    maxLength={120}
                  />
                  <View style={styles.priorityEditRow}>
                    {(['low', 'normal', 'urgent'] as const).map((p) => (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.priorityChip,
                          {
                            backgroundColor: editPriority === p ? '#2474EB' : theme.surfaceAlt,
                            borderColor: editPriority === p ? '#2474EB' : theme.border,
                          },
                        ]}
                        onPress={() => setEditPriority(p)}
                      >
                        <Text
                          style={[
                            styles.priorityChipText,
                            { color: editPriority === p ? '#FFFFFF' : theme.textSub },
                          ]}
                        >
                          {p === 'urgent' ? 'Penting' : p === 'low' ? 'Santai' : 'Normal'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={styles.saveEditTaskBtn} onPress={handleSaveTaskEdit}>
                      <Check size={14} color="#FFFFFF" />
                      <Text style={styles.saveEditTaskText}>Simpan</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  {/* Task Title */}
                  <View style={styles.titleRow}>
                    <Text
                      style={[
                        styles.taskTitle,
                        { color: liveTask.isCompleted ? theme.textMuted : theme.text },
                        liveTask.isCompleted && styles.taskTitleCompleted,
                      ]}
                    >
                      {liveTask.title}
                    </Text>
                  </View>

                  {/* Progressive Disclosure: Linked Subject & Room revealed in Detail Modal */}
                  {linkedSubject ? (
                    <View
                      style={[
                        styles.linkedMetaRow,
                        { backgroundColor: theme.canvas, borderColor: theme.border },
                      ]}
                    >
                      <Text style={[styles.linkedMetaText, { color: theme.textSub }]}>
                        {linkedSubject.name}
                      </Text>
                      {linkedSubject.room ? (
                        <View style={styles.linkedRoomChip}>
                          <MapPin size={12} color={theme.accent} />
                          <Text style={[styles.linkedRoomText, { color: theme.text }]}>
                            {linkedSubject.room}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </>
              )}

              {/* Progress Bar */}
              <View
                style={[
                  styles.progressContainer,
                  { backgroundColor: theme.canvas, borderColor: theme.border },
                ]}
              >
                <View style={styles.progressLabelRow}>
                  <Text style={[styles.progressLabel, { color: theme.textSub }]}>
                    Progres Subtask: {completedSubtasks}/{totalSubtasks} Selesai
                  </Text>
                  <Text style={[styles.progressPercentage, { color: theme.accent }]}>
                    {progressPercent}%
                  </Text>
                </View>
                <View style={[styles.progressBarTrack, { backgroundColor: theme.rangeTrack }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${progressPercent}%`, backgroundColor: theme.accent },
                    ]}
                  />
                </View>
              </View>

              {/* Auto Breakdown Action Button */}
              {totalSubtasks === 0 && (
                <TouchableOpacity
                  style={[
                    styles.autoBreakdownBtn,
                    { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                  ]}
                  onPress={handleAutoBreakdown}
                >
                  <Sparkles size={15} color={theme.accent} />
                  <Text style={[styles.autoBreakdownText, { color: theme.accent }]}>
                    Pecah Jadi Langkah-Langkah Mini (Otomatis)
                  </Text>
                </TouchableOpacity>
              )}

              {/* Subtasks List */}
              <Text style={[styles.sectionSubtitle, { color: theme.text }]}>
                Langkah-Langkah Pengerjaan:
              </Text>
              <ScrollView style={styles.subtaskScroll} showsVerticalScrollIndicator={false}>
                {totalSubtasks === 0 ? (
                  <View
                    style={[
                      styles.actionableEmptySubtasksCard,
                      { backgroundColor: theme.canvas, borderColor: theme.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.emptySubtaskIconCircle,
                        { backgroundColor: theme.accentSoft },
                      ]}
                    >
                      <Sparkles size={18} color={theme.accent} />
                    </View>
                    <Text style={[styles.emptySubtaskTitle, { color: theme.text }]}>
                      Tugas Masih Utuh &amp; Berat?
                    </Text>
                    <Text style={[styles.emptySubtaskSubtitle, { color: theme.textSub }]}>
                      Pecah tugas ini jadi potongan langkah mini 10–15 menitan agar cepat selesai.
                    </Text>
                    <TouchableOpacity
                      style={styles.emptySubtaskCtaBtn}
                      onPress={handleAutoBreakdown}
                      activeOpacity={0.85}
                    >
                      <Sparkles size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.emptySubtaskCtaText}>Pecah Otomatis Sekarang</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  liveTask.subtasks.map((sub) => (
                    <View
                      key={sub.id}
                      style={[
                        styles.subtaskItem,
                        { backgroundColor: theme.canvas, borderColor: theme.border },
                      ]}
                    >
                      <AnimatedCheckbox
                        checked={sub.isCompleted}
                        onPress={() => handleToggleSubtask(sub.id, sub.isCompleted)}
                        size={19}
                      />
                      <Text
                        style={[
                          styles.subtaskTitle,
                          { color: sub.isCompleted ? theme.textMuted : theme.text },
                          sub.isCompleted && styles.subtaskTitleCompleted,
                        ]}
                        onPress={() => handleToggleSubtask(sub.id, sub.isCompleted)}
                      >
                        {sub.title}
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleDeleteSubtask(sub.id)}
                        style={styles.deleteSubtaskBtn}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus subtask"
                      >
                        <Trash2 size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>

              {/* Add Custom Subtask Input */}
              <View style={styles.addSubtaskRow}>
                <TextInput
                  style={[
                    styles.subtaskInput,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.borderStrong,
                      color: theme.text,
                    },
                  ]}
                  placeholder="Tambah langkah mini (+)…"
                  placeholderTextColor={theme.textMuted}
                  value={newSubtaskTitle}
                  onChangeText={setNewSubtaskTitle}
                  maxLength={120}
                  onSubmitEditing={handleAddSubtask}
                />
                <TouchableOpacity style={styles.addSubtaskBtn} onPress={handleAddSubtask}>
                  <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
                </TouchableOpacity>
              </View>

              {/* Action Buttons: Complete (+20 EXP) & Delete with Cross-Platform Inline Confirm */}
              {isConfirmingDelete ? (
                <View
                  style={[
                    styles.confirmDeleteBox,
                    { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                  ]}
                >
                  <Text style={[styles.confirmDeleteTitle, { color: theme.dangerText }]}>
                    Hapus tugas "{liveTask.title}"?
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
                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={[
                      styles.focusActionBtn,
                      {
                        backgroundColor: liveTask.isCompleted ? theme.doneBg : theme.ctaBg,
                      },
                    ]}
                    onPress={handleToggleMainTask}
                    activeOpacity={0.85}
                  >
                    <Check
                      size={16}
                      color={liveTask.isCompleted ? theme.doneText : theme.ctaText}
                      strokeWidth={2.5}
                    />
                    <Text
                      style={[
                        styles.focusActionText,
                        { color: liveTask.isCompleted ? theme.doneText : theme.ctaText },
                      ]}
                    >
                      {liveTask.isCompleted ? 'Selesai · +20 EXP' : 'Selesai (+20 EXP)'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.deleteBtn,
                      { backgroundColor: theme.dangerBg, borderWidth: 1, borderColor: theme.dangerBorder },
                    ]}
                    onPress={() => {
                      triggerHaptic('light');
                      setIsConfirmingDelete(true);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Hapus tugas"
                  >
                    <Trash2 size={16} color={theme.dangerText} />
                    <Text style={[styles.deleteBtnText, { color: theme.dangerText }]}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Floating Action Feedback Toast */}
              <ActionFeedbackToast
                visible={toast.visible}
                message={toast.message}
                subMessage={toast.subMessage}
                type={toast.type}
                onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
                topOffset={20}
              />
        </KeyboardAvoidingView>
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
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deadlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  deadlineText: {
    fontSize: 11,
    color: '#1D4ED8',
    fontWeight: '700',
  },
  deadlineChangeHint: {
    fontSize: 10,
    color: '#2563EB',
    fontWeight: '800',
    textDecorationLine: 'underline',
    marginLeft: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  linkedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    marginBottom: 12,
  },
  linkedMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  linkedRoomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkedRoomText: {
    fontSize: 12,
    fontWeight: '600',
  },
  checkButton: {
    marginTop: 2,
  },
  taskTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#0F1B33',
    lineHeight: 24,
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  progressContainer: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  progressPercentage: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  progressBarTrack: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2563EB',
    borderRadius: 4,
  },
  autoBreakdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
    marginBottom: 14,
  },
  autoBreakdownText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  sectionSubtitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F1B33',
    marginBottom: 8,
  },
  subtaskScroll: {
    maxHeight: 180,
    marginBottom: 12,
  },
  emptySubtasks: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
  },
  emptySubtasksText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    textAlign: 'center',
  },
  subtaskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 6,
  },
  subtaskCheckBtn: {
    marginRight: 10,
  },
  uncheckedBox: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.8,
    borderColor: '#94A3B8',
  },
  subtaskTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
  },
  subtaskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  deleteSubtaskBtn: {
    padding: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSubtaskRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  subtaskInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F1B33',
  },
  addSubtaskBtn: {
    backgroundColor: '#2563EB',
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  focusActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 8,
  },
  focusActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  deleteBtn: {
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  deadlinePickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  deadlineChipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  deadlineChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  editErrorText: {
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
  actionableEmptySubtasksCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EDF1F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySubtaskIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptySubtaskTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F1B33',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtaskSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  emptySubtaskCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  emptySubtaskCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  editTaskHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  editTaskHeaderBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  editTaskCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    padding: 10,
    gap: 8,
    marginBottom: 12,
  },
  priorityEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priorityChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  priorityChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  priorityChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  priorityChipTextActive: {
    color: '#FFFFFF',
  },
  saveEditTaskBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  saveEditTaskText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

