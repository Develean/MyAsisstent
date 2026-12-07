import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  Platform,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../../../store/store';
import {
  ScheduleWithSubject,
  deleteSchedule,
  updateSchedule,
  updateSubject,
} from '../scheduleSlice';
import { addTask, deleteTask, toggleTaskCompletion } from '../../tasks/taskSlice';
import { autoGenerateSubtasks } from '../../tasks/subtaskEngine';
import { LocalDataRepository } from '../../../db/repository';
import { generateId } from '../../../shared/utils/idGenerator';
import { getEndOfWeekDeadlineISO } from '../../../shared/utils/dateUtils';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { renderSubjectIcon } from '../../../shared/utils/subjectIcons';
import {
  X,
  Clock,
  MapPin,
  User as UserIcon,
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Pencil,
  Check,
} from 'lucide-react-native';

const DAYS_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const normalizeHHMM = (raw: string, fallback: string): string => {
  const m = raw.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return fallback;
  const h = Math.max(0, Math.min(23, parseInt(m[1], 10)));
  const min = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
};

interface SubjectDetailModalProps {
  schedule: ScheduleWithSubject | null;
  visible: boolean;
  onClose: () => void;
}

export const SubjectDetailModal: React.FC<SubjectDetailModalProps> = ({
  schedule,
  visible,
  onClose,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const tasks = useAppSelector((state) => state.tasks.tasks);
  const schedules = useAppSelector((state) => state.schedule.schedules);
  const liveSchedule = schedule
    ? schedules.find((s) => s.id === schedule.id) || schedule
    : null;

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<number | null>(null);
  const [editError, setEditError] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editTeacher, setEditTeacher] = useState('');
  const [editDay, setEditDay] = useState('Senin');
  const [editStart, setEditStart] = useState('08:00');
  const [editEnd, setEditEnd] = useState('09:30');

  useEffect(() => {
    if (liveSchedule && visible) {
      setIsEditing(false);
      setIsAddingTask(false);
      setIsConfirmingDelete(false);
      setConfirmDeleteTaskId(null);
      setEditError('');
      setEditName(liveSchedule.subject.name);
      setEditRoom(liveSchedule.subject.room || '');
      setEditTeacher(liveSchedule.subject.teacher || '');
      setEditDay(liveSchedule.dayOfWeek);
      setEditStart(liveSchedule.startTime);
      setEditEnd(liveSchedule.endTime || '09:00');
    }
  }, [liveSchedule?.id, visible]);

  if (!liveSchedule) return null;

  const subjectTasks = tasks.filter((t) => t.subjectId === liveSchedule.subjectId);

  const handleSaveEdit = () => {
    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError('Nama mata pelajaran tidak boleh kosong.');
      return;
    }
    setEditError('');

    const startTime = normalizeHHMM(editStart, liveSchedule.startTime);
    const endTime = normalizeHHMM(editEnd, liveSchedule.endTime || '09:00');

    const updatedSub = {
      ...liveSchedule.subject,
      name: cleanName.slice(0, 60),
      room: editRoom.trim().slice(0, 40),
      teacher: editTeacher.trim().slice(0, 50),
      initial: cleanName.charAt(0).toUpperCase() || liveSchedule.subject.initial,
    };

    const updatedSch: ScheduleWithSubject = {
      ...liveSchedule,
      dayOfWeek: editDay,
      startTime,
      endTime,
      subject: updatedSub,
    };

    triggerHaptic('success');
    dispatch(updateSubject(updatedSub));
    LocalDataRepository.saveSubject(updatedSub, 'user');
    dispatch(updateSchedule(updatedSch));
    LocalDataRepository.saveSchedule(updatedSch, 'user');
    setIsEditing(false);
    onClose();
  };

  const handleCreateTask = () => {
    if (!newTaskTitle.trim()) return;
    const taskId = generateId();
    const generated = autoGenerateSubtasks(newTaskTitle.trim(), liveSchedule.subject.name);
    const subtasks = generated.map((g) => ({
      id: generateId(),
      taskId,
      title: g.title,
      isCompleted: false,
      orderIdx: g.orderIdx,
    }));

    const newTask = {
      id: taskId,
      title: newTaskTitle.trim(),
      subjectId: liveSchedule.subjectId,
      priority: 'normal' as const,
      isCompleted: false,
      deadlineDate: getEndOfWeekDeadlineISO(),
      createdAt: new Date().toISOString(),
      subtasks,
    };

    dispatch(addTask(newTask));
    LocalDataRepository.saveTask(newTask);
    setNewTaskTitle('');
    setIsAddingTask(false);
  };

  const handleConfirmDeleteSchedule = () => {
    triggerHaptic('medium');
    dispatch(deleteSchedule(liveSchedule.id));
    LocalDataRepository.deleteSchedule(liveSchedule.id, 'user');
    setIsConfirmingDelete(false);
    onClose();
  };

  const handleDeleteLinkedTask = (taskId: number) => {
    triggerHaptic('medium');
    dispatch(deleteTask(taskId));
    LocalDataRepository.deleteTask(taskId, 'user');
    setConfirmDeleteTaskId(null);
  };

  const handleToggleTask = (task: (typeof tasks)[0]) => {
    const nextCompleted = !task.isCompleted;
    dispatch(toggleTaskCompletion(task.id));
    LocalDataRepository.updateTaskCompletion(task.id, nextCompleted);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: theme.overlayBg }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup modal"
        />
        <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
          <View style={[styles.handleBar, { backgroundColor: theme.borderStrong }]} />

          {/* Header */}
          <View style={[styles.headerRow, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.accentSoft }]}>
                {renderSubjectIcon(liveSchedule.subject.name, theme.accent, 20)}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.subjectTitle, { color: theme.text }]} numberOfLines={1}>
                  {liveSchedule.subject.name}
                </Text>
                <Text style={[styles.subjectSub, { color: theme.textMuted }]}>
                  {liveSchedule.specificDate
                    ? `${liveSchedule.specificDate} (${liveSchedule.dayOfWeek})`
                    : liveSchedule.dayOfWeek}{' '}
                  · {liveSchedule.startTime}–{liveSchedule.endTime || '09:00'}
                </Text>
              </View>
            </View>

            <View style={styles.headerActionBtns}>
              <TouchableOpacity
                onPress={() => {
                  setIsConfirmingDelete(false);
                  setEditError('');
                  setIsEditing((prev) => !prev);
                }}
                style={[styles.editPillBtn, { backgroundColor: theme.accentSoft }]}
                accessibilityLabel="Edit jadwal"
              >
                <Pencil size={13} color={theme.accent} />
                <Text style={[styles.editPillText, { color: theme.accent }]}>
                  {isEditing ? 'Batal' : 'Edit'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
                accessibilityLabel="Tutup detail jadwal"
              >
                <X size={17} color={theme.textSub} />
              </TouchableOpacity>
            </View>
          </View>

          {isEditing ? (
            <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
              {editError ? (
                <Text style={[styles.errorText, { color: theme.dangerText }]}>{editError}</Text>
              ) : null}
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Nama mata pelajaran</Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                    ]}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Mis. Matematika Wajib"
                    placeholderTextColor={theme.textMuted}
                  />

                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Hari</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    <View style={styles.daysRow}>
                      {DAYS_LIST.map((d) => {
                        const active = editDay === d;
                        return (
                          <TouchableOpacity
                            key={d}
                            style={[
                              styles.dayChip,
                              {
                                backgroundColor: active ? '#2474EB' : theme.surfaceAlt,
                                borderColor: active ? '#2474EB' : theme.border,
                              },
                            ]}
                            onPress={() => setEditDay(d)}
                          >
                            <Text
                              style={[
                                styles.dayChipText,
                                { color: active ? '#FFFFFF' : theme.textSub },
                              ]}
                            >
                              {d}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>

                  <View style={styles.twoColRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Jam mulai</Text>
                      <TextInput
                        style={[
                          styles.editInput,
                          { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                        value={editStart}
                        onChangeText={setEditStart}
                        placeholder="08:00"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Jam selesai</Text>
                      <TextInput
                        style={[
                          styles.editInput,
                          { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                        value={editEnd}
                        onChangeText={setEditEnd}
                        placeholder="09:30"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                  </View>

                  <View style={styles.twoColRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Ruangan</Text>
                      <TextInput
                        style={[
                          styles.editInput,
                          { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                        value={editRoom}
                        onChangeText={setEditRoom}
                        placeholder="Lab Fisika 2"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Pengajar</Text>
                      <TextInput
                        style={[
                          styles.editInput,
                          { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                        value={editTeacher}
                        onChangeText={setEditTeacher}
                        placeholder="Pak Hendra"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.saveEditBtn, { backgroundColor: theme.ctaBg }]}
                    onPress={handleSaveEdit}
                    activeOpacity={0.85}
                  >
                    <Check size={16} color={theme.ctaText} strokeWidth={2.5} />
                    <Text style={[styles.saveEditBtnText, { color: theme.ctaText }]}>
                      Simpan perubahan
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              ) : (
                <View style={styles.body}>
                  {/* Progressive Disclosure Info Card: Room, Teacher, Time */}
                  <View
                    style={[
                      styles.infoCard,
                      { backgroundColor: theme.canvas, borderColor: theme.border },
                    ]}
                  >
                    <View style={styles.infoRow}>
                      <MapPin size={15} color={theme.accent} />
                      <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Ruangan</Text>
                      <Text style={[styles.infoVal, { color: theme.text }]} numberOfLines={1}>
                        {liveSchedule.subject.room || 'Belum diisi'}
                      </Text>
                    </View>
                    <View style={[styles.infoRow, { borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 9 }]}>
                      <UserIcon size={15} color={theme.accent} />
                      <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Pengajar</Text>
                      <Text style={[styles.infoVal, { color: theme.text }]} numberOfLines={1}>
                        {liveSchedule.subject.teacher || 'Belum diisi'}
                      </Text>
                    </View>
                    <View style={[styles.infoRow, { borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 9 }]}>
                      <Clock size={15} color={theme.accent} />
                      <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Jam</Text>
                      <Text style={[styles.infoVal, { color: theme.text }]}>
                        {liveSchedule.startTime}–{liveSchedule.endTime || '09:00'}
                      </Text>
                    </View>
                  </View>

                  {/* Linked Tasks */}
                  <View style={styles.sectionTitleRow}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>
                      Tugas mapel ini ({subjectTasks.length})
                    </Text>
                    <TouchableOpacity
                      style={[styles.addTaskInlineBtn, { backgroundColor: theme.accentSoft }]}
                      onPress={() => setIsAddingTask(!isAddingTask)}
                    >
                      <Plus size={13} color={theme.accent} />
                      <Text style={[styles.addTaskInlineText, { color: theme.accent }]}>Tugas</Text>
                    </TouchableOpacity>
                  </View>

                  {isAddingTask ? (
                    <View style={styles.addTaskBox}>
                      <TextInput
                        style={[
                          styles.taskInput,
                          { backgroundColor: theme.inputBg, borderColor: theme.borderStrong, color: theme.text },
                        ]}
                        placeholder={`Tugas ${liveSchedule.subject.name}…`}
                        placeholderTextColor={theme.textMuted}
                        value={newTaskTitle}
                        onChangeText={setNewTaskTitle}
                        autoFocus
                      />
                      <TouchableOpacity style={styles.saveTaskBtn} onPress={handleCreateTask}>
                        <Text style={styles.saveTaskBtnText}>Simpan</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  <ScrollView style={styles.tasksScroll} showsVerticalScrollIndicator={false}>
                    {subjectTasks.length === 0 ? (
                      <View
                        style={[
                          styles.emptyTasksBox,
                          { backgroundColor: theme.canvas, borderColor: theme.border },
                        ]}
                      >
                        <BookOpen size={20} color={theme.textMuted} />
                        <Text style={[styles.emptyTasksText, { color: theme.textMuted }]}>
                          Belum ada tugas untuk mata pelajaran ini.
                        </Text>
                      </View>
                    ) : (
                      subjectTasks.map((task) => (
                        <View
                          key={task.id}
                          style={[
                            styles.taskItem,
                            { backgroundColor: theme.canvas, borderColor: theme.border },
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => handleToggleTask(task)}
                            style={styles.taskCheck}
                          >
                            {task.isCompleted ? (
                              <CheckCircle2 size={18} color={theme.doneText} />
                            ) : (
                              <Circle size={18} color={theme.textMuted} />
                            )}
                          </TouchableOpacity>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.taskItemTitle,
                                { color: task.isCompleted ? theme.textMuted : theme.text },
                                task.isCompleted && styles.taskItemTitleCompleted,
                              ]}
                            >
                              {task.title}
                            </Text>
                            {task.subtasks.length > 0 ? (
                              <Text style={[styles.subtaskCountText, { color: theme.accent }]}>
                                {task.subtasks.filter((s) => s.isCompleted).length}/
                                {task.subtasks.length} subtask selesai
                              </Text>
                            ) : null}
                          </View>
                          {confirmDeleteTaskId === task.id ? (
                            <View style={styles.inlineMiniConfirm}>
                              <TouchableOpacity
                                onPress={() => setConfirmDeleteTaskId(null)}
                                style={[styles.miniCancelBtn, { backgroundColor: theme.surfaceAlt }]}
                              >
                                <Text style={[styles.miniCancelText, { color: theme.textSub }]}>Batal</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => handleDeleteLinkedTask(task.id)}
                                style={[styles.miniDeleteBtn, { backgroundColor: theme.dangerText }]}
                              >
                                <Text style={styles.miniDeleteText}>Hapus</Text>
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <TouchableOpacity
                              onPress={() => setConfirmDeleteTaskId(task.id)}
                              style={styles.taskTrashBtn}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              accessibilityLabel={`Hapus tugas ${task.title}`}
                            >
                              <Trash2 size={14} color={theme.dangerText} />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))
                    )}
                  </ScrollView>

                  {/* Footer Actions / Inline Cross-Platform Delete Confirm */}
                  {isConfirmingDelete ? (
                    <View
                      style={[
                        styles.confirmDeleteBox,
                        { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                      ]}
                    >
                      <Text style={[styles.confirmDeleteTitle, { color: theme.dangerText }]}>
                        Hapus jadwal "{liveSchedule.subject.name}" ({liveSchedule.dayOfWeek},{' '}
                        {liveSchedule.startTime}–{liveSchedule.endTime || '09:00'})?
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
                          onPress={handleConfirmDeleteSchedule}
                          activeOpacity={0.85}
                        >
                          <Trash2 size={14} color="#FFFFFF" />
                          <Text style={styles.confirmDangerText}>Ya, Hapus</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.footerActionsRow}>
                      <TouchableOpacity
                        style={[
                          styles.editScheduleBtn,
                          { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                        ]}
                        onPress={() => setIsEditing(true)}
                      >
                        <Pencil size={14} color={theme.accent} />
                        <Text style={[styles.editScheduleText, { color: theme.accent }]}>
                          Edit jadwal
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.deleteScheduleBtn,
                          { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
                        ]}
                        onPress={() => {
                          triggerHaptic('light');
                          setIsConfirmingDelete(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus jadwal pelajaran"
                      >
                        <Trash2 size={14} color={theme.dangerText} />
                        <Text style={[styles.deleteScheduleText, { color: theme.dangerText }]}>
                          Hapus
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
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
    paddingTop: 10,
    maxHeight: '88%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  subjectSub: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  headerActionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editPillText: {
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
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  infoCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 13,
    gap: 9,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 12,
    width: 68,
  },
  infoVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 5,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '500',
    marginBottom: 12,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  dayChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  saveEditBtn: {
    marginTop: 4,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveEditBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  addTaskInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  addTaskInlineText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addTaskBox: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  taskInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  saveTaskBtn: {
    backgroundColor: '#2474EB',
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveTaskBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tasksScroll: {
    maxHeight: 165,
    marginBottom: 14,
  },
  emptyTasksBox: {
    borderRadius: 13,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    gap: 5,
  },
  emptyTasksText: {
    fontSize: 12,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 6,
  },
  taskCheck: {
    marginRight: 10,
  },
  taskItemTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  taskItemTitleCompleted: {
    textDecorationLine: 'line-through',
  },
  subtaskCountText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  footerActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editScheduleBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  editScheduleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteScheduleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  deleteScheduleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  taskTrashBtn: {
    padding: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineMiniConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniCancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  miniCancelText: {
    fontSize: 11,
    fontWeight: '600',
  },
  miniDeleteBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  miniDeleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  confirmDeleteBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  confirmDeleteTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  confirmActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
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
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 10,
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
