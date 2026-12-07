import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useAppDispatch } from '../../../store/store';
import { TaskWithSubtasks, deleteTask } from '../taskSlice';
import { LocalDataRepository } from '../../../db/repository';
import { Subject } from '../../../db/schema';
import { formatDeadlineDisplay } from '../../../shared/utils/dateUtils';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useAppTheme } from '../../../shared/theme/appTheme';
import {
  X,
  CheckCircle2,
  Clock,
  ListTodo,
  CheckSquare,
  Plus,
  Trash2,
} from 'lucide-react-native';

interface AllTasksModalProps {
  visible: boolean;
  onClose: () => void;
  tasks: TaskWithSubtasks[];
  subjects: Subject[];
  isManualInputEnabled?: boolean;
  onSelectTask: (task: TaskWithSubtasks) => void;
  onToggleTask?: (task: TaskWithSubtasks) => void;
  onOpenQuickAdd: () => void;
}

export const AllTasksModal: React.FC<AllTasksModalProps> = ({
  visible,
  onClose,
  tasks,
  subjects,
  isManualInputEnabled = false,
  onSelectTask,
  onToggleTask,
  onOpenQuickAdd,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('pending');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const handleConfirmDeleteTask = (taskId: number) => {
    triggerHaptic('medium');
    dispatch(deleteTask(taskId));
    LocalDataRepository.deleteTask(taskId, 'user');
    setConfirmDeleteId(null);
  };

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'pending') return !t.isCompleted;
    if (filter === 'completed') return t.isCompleted;
    return true;
  });

  const getSubjectInfo = (subjectId?: number | null) => {
    if (!subjectId) return null;
    return subjects.find((s) => s.id === subjectId) || null;
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlayBg }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup daftar tugas"
        />
        <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <View style={[styles.iconCircle, { backgroundColor: theme.accentSoft }]}>
                    <ListTodo size={18} color={theme.accent} />
                  </View>
                  <Text style={[styles.title, { color: theme.text }]}>Daftar Semua Tugas</Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={18} color={theme.textSub} />
                </TouchableOpacity>
              </View>

              {/* Filter Tabs */}
              <View style={[styles.filterTabs, { backgroundColor: theme.surfaceSoft }]}>
                {[
                  { key: 'pending', label: 'Tertunda' },
                  { key: 'completed', label: 'Selesai' },
                  { key: 'all', label: 'Semua' },
                ].map((item) => {
                  const isActive = filter === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[
                        styles.filterTab,
                        isActive && [styles.filterTabActive, { backgroundColor: theme.surface }],
                      ]}
                      onPress={() => {
                        triggerHaptic('selection');
                        setFilter(item.key as any);
                      }}
                    >
                      <Text
                        style={[
                          styles.filterTabText,
                          { color: isActive ? theme.text : theme.textSub },
                          isActive && styles.filterTabTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Tasks List */}
              <ScrollView style={styles.taskListScroll} showsVerticalScrollIndicator={false}>
                {filteredTasks.length > 0 ? (
                  filteredTasks.map((t) => {
                    const sub = getSubjectInfo(t.subjectId);
                    const initial = sub?.initial || t.title.charAt(0).toUpperCase() || 'T';

                    return (
                      <View
                        key={t.id}
                        style={[
                          styles.taskCard,
                          { backgroundColor: theme.canvas, borderColor: theme.border },
                          t.isCompleted && styles.taskCardCompleted,
                        ]}
                      >
                        <TouchableOpacity
                          style={styles.taskCardMain}
                          onPress={() => {
                            setConfirmDeleteId(null);
                            onClose();
                            setTimeout(() => onSelectTask(t), 180);
                          }}
                          activeOpacity={0.75}
                        >
                          <View style={[styles.subjectBox, { backgroundColor: theme.accentSoft }]}>
                            <Text style={[styles.subjectInitial, { color: theme.accent }]}>
                              {initial}
                            </Text>
                          </View>

                          <View style={styles.taskMiddle}>
                            <View style={styles.taskTitleRow}>
                              <Text
                                style={[
                                  styles.taskTitle,
                                  { color: t.isCompleted ? theme.textMuted : theme.text },
                                  t.isCompleted && styles.taskTitleCompleted,
                                ]}
                                numberOfLines={1}
                              >
                                {t.title}
                              </Text>
                              {t.priority === 'urgent' && !t.isCompleted && (
                                <View style={[styles.urgentBadge, { backgroundColor: theme.dangerBg }]}>
                                  <Text style={[styles.urgentBadgeText, { color: theme.dangerText }]}>
                                    Penting
                                  </Text>
                                </View>
                              )}
                            </View>

                            <View style={styles.taskMetaRow}>
                              <Clock size={11} color={theme.textMuted} />
                              <Text style={[styles.deadlineText, { color: theme.textMuted }]}>
                                {formatDeadlineDisplay(t.deadlineDate)}
                              </Text>
                              {t.subtasks.length > 0 && (
                                <Text style={[styles.subtaskBadge, { color: theme.accent }]}>
                                  · {t.subtasks.filter((s) => s.isCompleted).length}/{t.subtasks.length} subtask
                                </Text>
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>

                        {confirmDeleteId === t.id ? (
                          <View style={styles.inlineConfirmRow}>
                            <TouchableOpacity
                              style={[styles.inlineCancelBtn, { backgroundColor: theme.surfaceAlt }]}
                              onPress={() => setConfirmDeleteId(null)}
                            >
                              <Text style={[styles.inlineCancelText, { color: theme.textSub }]}>Batal</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.inlineDeleteBtn, { backgroundColor: theme.dangerText }]}
                              onPress={() => handleConfirmDeleteTask(t.id)}
                            >
                              <Text style={styles.inlineDeleteText}>Hapus</Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <View style={styles.cardRightActions}>
                            {t.isCompleted ? (
                              <CheckCircle2 size={20} color={theme.doneText} />
                            ) : onToggleTask ? (
                              <TouchableOpacity
                                style={[styles.completeBtn, { backgroundColor: theme.doneBg }]}
                                onPress={() => onToggleTask(t)}
                                activeOpacity={0.8}
                                accessibilityLabel={`Selesaikan ${t.title}`}
                              >
                                <Text style={[styles.completeBtnText, { color: theme.doneText }]}>
                                  Selesai
                                </Text>
                              </TouchableOpacity>
                            ) : (
                              <View style={[styles.uncompletedCircle, { borderColor: theme.borderStrong }]} />
                            )}
                            <TouchableOpacity
                              style={[
                                styles.rowDeleteBtn,
                                { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                              ]}
                              onPress={() => {
                                triggerHaptic('light');
                                setConfirmDeleteId(t.id);
                              }}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityLabel={`Hapus tugas ${t.title}`}
                            >
                              <Trash2 size={14} color={theme.dangerText} />
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })
                ) : (
                  <View style={styles.emptyContainer}>
                    <CheckSquare size={32} color={theme.textMuted} style={{ marginBottom: 8 }} />
                    <Text style={[styles.emptyTitle, { color: theme.text }]}>
                      {filter === 'pending'
                        ? 'Semua tugas telah tuntas!'
                        : filter === 'completed'
                        ? 'Belum ada tugas yang diselesaikan'
                        : 'Belum ada tugas tersimpan'}
                    </Text>
                    <Text style={[styles.emptySubtitle, { color: theme.textSub }]}>
                      {filter === 'pending'
                        ? 'Bagus sekali! Kamu bisa membuat tugas baru untuk target belajarmu selanjutnya.'
                        : 'Tugas yang kamu selesaikan akan tercatat di sini sebagai riwayat.'}
                    </Text>
                  </View>
                )}
              </ScrollView>

              {/* Add New Task Floating CTA (Manual Input - Offline Only) */}
              {isManualInputEnabled ? (
                <TouchableOpacity
                  style={styles.addTaskBtn}
                  onPress={() => {
                    onClose();
                    setTimeout(() => onOpenQuickAdd(), 180);
                  }}
                  activeOpacity={0.85}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
                  <Text style={styles.addTaskBtnText}>Tambah Tugas Baru</Text>
                </TouchableOpacity>
              ) : null}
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
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F1B33',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  filterTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#2563EB',
  },
  taskListScroll: {
    maxHeight: 380,
    marginBottom: 14,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    gap: 10,
  },
  taskCardCompleted: {
    opacity: 0.65,
    backgroundColor: '#F1F5F9',
  },
  subjectBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectInitial: {
    fontSize: 15,
    fontWeight: '800',
  },
  taskMiddle: {
    flex: 1,
  },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F1B33',
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  urgentBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  urgentBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#DC2626',
  },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  deadlineText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  subtaskBadge: {
    fontSize: 11,
    color: '#2563EB',
    fontWeight: '600',
  },
  uncompletedCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: '#CBD5E1',
  },
  completeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  completeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F1B33',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  addTaskBtn: {
    height: 46,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  addTaskBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  taskCardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  cardRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowDeleteBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineCancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
  },
  inlineCancelText: {
    fontSize: 11,
    fontWeight: '600',
  },
  inlineDeleteBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  inlineDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
