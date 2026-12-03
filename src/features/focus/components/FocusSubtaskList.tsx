import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { AnimatedCheckbox } from '../../../shared/components/AnimatedCheckbox';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface SubtaskItem {
  id: number;
  taskId: number;
  title: string;
  isCompleted: boolean;
}

interface FocusSubtaskListProps {
  subtasks: SubtaskItem[];
  onToggleSubtask: (subtaskId: number, isCompleted: boolean) => void;
  newSubtaskTitle: string;
  onChangeNewSubtaskTitle: (text: string) => void;
  onAddNewSubtask: () => void;
}

export const FocusSubtaskList: React.FC<FocusSubtaskListProps> = ({
  subtasks,
  onToggleSubtask,
  newSubtaskTitle,
  onChangeNewSubtaskTitle,
  onAddNewSubtask,
}) => {
  const theme = useAppTheme();
  const completedCount = subtasks.filter((s) => s.isCompleted).length;
  const totalCount = subtasks.length;

  return (
    <View style={[styles.subtaskCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.subtaskHeaderRow}>
        <Text style={[styles.subtaskTitle, { color: theme.text }]}>Subtask / Langkah Kerja</Text>
        <View style={[styles.subtaskProgressBadge, { backgroundColor: theme.accentSoft }]}>
          <Text style={[styles.subtaskProgressText, { color: theme.accent }]}>
            {completedCount} dari {totalCount} tuntas
          </Text>
        </View>
      </View>

      {subtasks.length > 0 ? (
        <View style={styles.subtaskList}>
          {subtasks.map((item) => (
            <View
              key={item.id}
              style={[styles.subtaskItemRow, { backgroundColor: theme.canvas }]}
            >
              <AnimatedCheckbox
                checked={item.isCompleted}
                onPress={() => onToggleSubtask(item.id, item.isCompleted)}
                size={20}
              />
              <Text
                style={[
                  styles.subtaskItemText,
                  { color: item.isCompleted ? theme.textMuted : theme.text },
                  item.isCompleted && styles.subtaskItemTextDone,
                ]}
                onPress={() => onToggleSubtask(item.id, item.isCompleted)}
              >
                {item.title}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.emptySubtaskHint, { color: theme.textMuted }]}>
          Belum ada subtask untuk tugas ini. Tambah langkah kerja di bawah:
        </Text>
      )}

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
          placeholder="Tambah langkah baru…"
          placeholderTextColor={theme.textMuted}
          value={newSubtaskTitle}
          onChangeText={onChangeNewSubtaskTitle}
          onSubmitEditing={onAddNewSubtask}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[
            styles.addSubtaskBtn,
            { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
          ]}
          onPress={onAddNewSubtask}
          activeOpacity={0.8}
        >
          <Text style={[styles.addSubtaskBtnText, { color: theme.accent }]}>+ Tambah</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  subtaskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  subtaskHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  subtaskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F1B33',
  },
  subtaskProgressBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  subtaskProgressText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  subtaskList: {
    marginBottom: 14,
    gap: 10,
  },
  subtaskItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 12,
  },
  subtaskItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    flex: 1,
  },
  subtaskItemTextDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  emptySubtaskHint: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    marginBottom: 14,
  },
  addSubtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subtaskInput: {
    flex: 1,
    height: 42,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F1B33',
  },
  addSubtaskBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  addSubtaskBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
});
