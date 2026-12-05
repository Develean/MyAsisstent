import { getDb } from './client';
import { readWebDb, writeWebDb } from './webFallbackStore';
import { Subject, Schedule, Task, Subtask, Exam, Note } from './schema';
import { TaskWithSubtasks } from '../features/tasks/taskSlice';
import { ScheduleWithSubject, ExamWithSubject } from '../features/schedule/scheduleSlice';
import { NoteWithSubject } from '../features/notes/noteSlice';
import { calculateDaysLeft, getDateOnlyString } from '../shared/utils/dateUtils';
import { nowUtcIso } from '../shared/utils/dateTimeUtils';
import { getDeviceIdSync } from '../shared/utils/deviceId';
import { OfflineSyncQueueService } from '../features/network/services/offlineSyncQueue';
import { SecureStorageAdapter } from '../shared/utils/secureStorage';
import {
  generateSalt,
  generateSessionToken,
  hashPasswordWithSalt,
  hashString,
  isLegacyPasswordHash,
  timingSafeEqual,
  verifyPasswordWithSalt,
} from '../shared/utils/cryptoUtils';
import { isDisposableEmail } from '../shared/utils/authValidation';

import { DriveSyncBundle, SyncRecord } from '../features/storage/types/driveSyncTypes';

export type MutationSource = 'user' | 'ai' | 'sync' | 'undo';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  needsCredentials: boolean;
  authProvider?: 'email' | 'google';
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  code?: 'DIFFERENT_ACCOUNT_EXISTS' | 'GOOGLE_ONLY_ACCOUNT';
  existingEmail?: string;
  isNewAccount?: boolean;
  user?: AuthUser;
  retryAfterSeconds?: number;
}

const COMMON_PASSWORDS = new Set([
  '12345678',
  'password',
  'qwertyui',
  'myasisten',
  '11111111',
  'admin123',
  'rahasia1',
  'belajar1',
]);

/**
 * Safely returns the SQLite handle on native mobile (and in tests),
 * or null on Web when SharedArrayBuffer is unavailable so WebFallbackStore is used seamlessly.
 */
const tryGetDb = () => {
  try {
    return getDb();
  } catch {
    return null;
  }
};

export class LocalDataRepository {
  /**
   * Load all active subjects (excluding soft-deleted)
   */
  static loadSubjects(): Subject[] {
    const db = tryGetDb();
    if (!db) {
      return readWebDb()
        .subjects.filter((s) => !s.deletedAt)
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    }
    try {
      return db.getAllSync<Subject>(
        'SELECT * FROM subjects WHERE deleted_at IS NULL ORDER BY name ASC;'
      );
    } catch (err) {
      console.warn('Failed to load subjects from SQLite:', err);
      return [];
    }
  }

  /**
   * Save subject
   */
  static saveSubject(subject: Subject, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.subjects.findIndex((s) => s.id === subject.id);
      const prevVersion = idx >= 0 ? Number(state.subjects[idx].version) || 1 : 0;
      const record = {
        ...subject,
        room: subject.room || '',
        teacher: subject.teacher || '',
        color: subject.color || '#2563EB',
        bgColor: subject.bgColor || '#DBEAFE',
        initial: subject.initial || 'M',
        version: prevVersion + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.subjects[idx] = record;
      else state.subjects.push(record);
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subjects', subject.id, 'UPSERT', subject);
      }
      return;
    }
    try {
      try {
        db.runSync(
          `INSERT OR REPLACE INTO subjects (
            id, name, room, teacher, color, bg_color, initial, version, device_id, updated_at, deleted_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM subjects WHERE id = ?), 1),
            ?, ?, NULL
          );`,
          [
            subject.id,
            subject.name,
            subject.room || '',
            subject.teacher || '',
            subject.color || '#2563EB',
            subject.bgColor || '#DBEAFE',
            subject.initial || 'M',
            subject.id,
            devId,
            now,
          ]
        );
      } catch {
        db.runSync(
          `INSERT OR REPLACE INTO subjects (
            id, name, room, color, bg_color, initial, version, device_id, updated_at, deleted_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM subjects WHERE id = ?), 1),
            ?, ?, NULL
          );`,
          [
            subject.id,
            subject.name,
            subject.room || '',
            subject.color || '#2563EB',
            subject.bgColor || '#DBEAFE',
            subject.initial || 'M',
            subject.id,
            devId,
            now,
          ]
        );
      }
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subjects', subject.id, 'UPSERT', subject);
      }
    } catch (err) {
      console.warn('Failed to save subject to SQLite:', err);
    }
  }

  /**
   * Soft-delete subject
   */
  static deleteSubject(subjectId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.schedules = state.schedules.map((sch) =>
        sch.subjectId === subjectId
          ? { ...sch, deletedAt: now, updatedAt: now, version: (Number(sch.version) || 1) + 1, deviceId: devId }
          : sch
      );
      state.subjects = state.subjects.map((s) =>
        s.id === subjectId
          ? { ...s, deletedAt: now, updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subjects', subjectId, 'DELETE', { id: subjectId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE schedules SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE subject_id = ?;`,
        [now, now, devId, subjectId]
      );
      db.runSync(
        `UPDATE subjects SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, subjectId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subjects', subjectId, 'DELETE', { id: subjectId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete subject from SQLite:', err);
    }
  }

  /**
   * Load all schedules with joined subject (excluding soft-deleted)
   */
  static loadSchedules(): ScheduleWithSubject[] {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const activeSubjects = new Map(
        state.subjects.filter((s) => !s.deletedAt).map((s) => [s.id, s])
      );
      return state.schedules
        .filter((s) => !s.deletedAt && (!s.subjectId || activeSubjects.has(s.subjectId) || !state.subjects.some((sub) => sub.id === s.subjectId)))
        .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
        .map((r) => {
          const sub = activeSubjects.get(r.subjectId);
          return {
            id: r.id,
            subjectId: r.subjectId,
            dayOfWeek: r.dayOfWeek,
            startTime: r.startTime,
            endTime: r.endTime || '09:00',
            specificDate: r.specificDate ?? null,
            subject: {
              id: sub?.id || r.subjectId,
              name: sub?.name || 'Mata Pelajaran',
              room: sub?.room || '',
              teacher: sub?.teacher || '',
              color: sub?.color || '#2563EB',
              bgColor: sub?.bgColor || '#DBEAFE',
              initial: sub?.initial || 'M',
            },
          };
        });
    }
    try {
      let rows: any[];
      try {
        rows = db.getAllSync<any>(`
          SELECT 
            s.id, s.subject_id as subjectId, s.day_of_week as dayOfWeek, s.start_time as startTime, s.end_time as endTime,
            s.specific_date as specificDate,
            sub.id as sub_id, sub.name as sub_name, sub.room as sub_room, sub.teacher as sub_teacher, sub.color as sub_color, sub.bg_color as sub_bgColor, sub.initial as sub_initial
          FROM schedules s
          LEFT JOIN subjects sub ON s.subject_id = sub.id
          WHERE s.deleted_at IS NULL AND (sub.deleted_at IS NULL OR sub.id IS NULL)
          ORDER BY s.start_time ASC;
        `);
      } catch {
        rows = db.getAllSync<any>(`
          SELECT 
            s.id, s.subject_id as subjectId, s.day_of_week as dayOfWeek, s.start_time as startTime, s.end_time as endTime,
            sub.id as sub_id, sub.name as sub_name, sub.room as sub_room, sub.color as sub_color, sub.bg_color as sub_bgColor, sub.initial as sub_initial
          FROM schedules s
          LEFT JOIN subjects sub ON s.subject_id = sub.id
          WHERE s.deleted_at IS NULL AND (sub.deleted_at IS NULL OR sub.id IS NULL)
          ORDER BY s.start_time ASC;
        `);
      }

      return rows.map((r) => ({
        id: r.id,
        subjectId: r.subjectId,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        specificDate: r.specificDate ?? null,
        subject: {
          id: r.sub_id || r.subjectId,
          name: r.sub_name || 'Mata Pelajaran',
          room: r.sub_room || '',
          teacher: r.sub_teacher || '',
          color: r.sub_color || '#2563EB',
          bgColor: r.sub_bgColor || '#DBEAFE',
          initial: r.sub_initial || 'M',
        },
      }));
    } catch (err) {
      console.warn('Failed to load schedules from SQLite:', err);
      return [];
    }
  }

  /**
   * Save schedule
   */
  static saveSchedule(schedule: ScheduleWithSubject, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.schedules.findIndex((s) => s.id === schedule.id);
      const prevVersion = idx >= 0 ? Number(state.schedules[idx].version) || 1 : 0;
      const record = {
        id: schedule.id,
        subjectId: schedule.subjectId,
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime || '09:00',
        specificDate: schedule.specificDate ?? null,
        version: prevVersion + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.schedules[idx] = record;
      else state.schedules.push(record);
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('schedules', schedule.id, 'UPSERT', schedule);
      }
      return;
    }
    try {
      try {
        db.runSync(
          `INSERT OR REPLACE INTO schedules (
            id, subject_id, day_of_week, start_time, end_time, specific_date, version, device_id, updated_at, deleted_at
          ) VALUES (
            ?, ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM schedules WHERE id = ?), 1),
            ?, ?, NULL
          );`,
          [
            schedule.id,
            schedule.subjectId,
            schedule.dayOfWeek,
            schedule.startTime,
            schedule.endTime,
            schedule.specificDate ?? null,
            schedule.id,
            devId,
            now,
          ]
        );
      } catch {
        db.runSync(
          `INSERT OR REPLACE INTO schedules (
            id, subject_id, day_of_week, start_time, end_time, version, device_id, updated_at, deleted_at
          ) VALUES (
            ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM schedules WHERE id = ?), 1),
            ?, ?, NULL
          );`,
          [
            schedule.id,
            schedule.subjectId,
            schedule.dayOfWeek,
            schedule.startTime,
            schedule.endTime,
            schedule.id,
            devId,
            now,
          ]
        );
      }
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('schedules', schedule.id, 'UPSERT', schedule);
      }
    } catch (err) {
      console.warn('Failed to save schedule to SQLite:', err);
    }
  }

  /**
   * Soft-delete schedule
   */
  static deleteSchedule(scheduleId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.schedules = state.schedules.map((s) =>
        s.id === scheduleId
          ? { ...s, deletedAt: now, updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('schedules', scheduleId, 'DELETE', { id: scheduleId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE schedules SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, scheduleId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('schedules', scheduleId, 'DELETE', { id: scheduleId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete schedule from SQLite:', err);
    }
  }

  /**
   * Load all tasks with subtasks (excluding soft-deleted)
   */
  static loadTasks(): TaskWithSubtasks[] {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const activeSubtasks = state.subtasks
        .filter((s) => !s.deletedAt)
        .sort((a, b) => (Number(a.orderIdx) || 0) - (Number(b.orderIdx) || 0));
      return state.tasks
        .filter((t) => !t.deletedAt)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((t) => ({
          id: t.id,
          subjectId: t.subjectId,
          title: t.title,
          deadlineDate: t.deadlineDate,
          priority: t.priority,
          isCompleted: Boolean(t.isCompleted),
          createdAt: t.createdAt,
          subtasks: activeSubtasks
            .filter((s) => s.taskId === t.id)
            .map((s) => ({
              id: s.id,
              taskId: s.taskId,
              title: s.title,
              isCompleted: Boolean(s.isCompleted),
              orderIdx: s.orderIdx,
            })),
        }));
    }
    try {
      const taskRows = db.getAllSync<any>(`
        SELECT 
          id, subject_id as subjectId, title, deadline_date as deadlineDate, priority, is_completed as isCompleted, created_at as createdAt
        FROM tasks
        WHERE deleted_at IS NULL
        ORDER BY id DESC;
      `);

      const subtaskRows = db.getAllSync<any>(`
        SELECT 
          id, task_id as taskId, title, is_completed as isCompleted, order_idx as orderIdx
        FROM subtasks
        WHERE deleted_at IS NULL
        ORDER BY order_idx ASC;
      `);

      return taskRows.map((t) => ({
        id: t.id,
        subjectId: t.subjectId,
        title: t.title,
        deadlineDate: t.deadlineDate,
        priority: t.priority,
        isCompleted: Boolean(t.isCompleted),
        createdAt: t.createdAt,
        subtasks: subtaskRows
          .filter((s) => s.taskId === t.id)
          .map((s) => ({
            id: s.id,
            taskId: s.taskId,
            title: s.title,
            isCompleted: Boolean(s.isCompleted),
            orderIdx: s.orderIdx,
          })),
      }));
    } catch (err) {
      console.warn('Failed to load tasks from SQLite:', err);
      return [];
    }
  }

  /**
   * Save task and sync its subtasks (removing deleted subtasks)
   */
  static saveTask(task: TaskWithSubtasks, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.tasks.findIndex((t) => t.id === task.id);
      const prevVersion = idx >= 0 ? Number(state.tasks[idx].version) || 1 : 0;
      const record = {
        id: task.id,
        subjectId: task.subjectId ?? null,
        title: task.title,
        deadlineDate: task.deadlineDate,
        priority: task.priority,
        isCompleted: Boolean(task.isCompleted),
        createdAt: task.createdAt || now,
        version: prevVersion + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.tasks[idx] = record;
      else state.tasks.push(record);

      const keepIds = new Set((task.subtasks || []).map((s) => s.id));
      state.subtasks = state.subtasks.map((s) =>
        s.taskId === task.id && !keepIds.has(s.id) && !s.deletedAt
          ? { ...s, deletedAt: now, updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      for (const sub of task.subtasks || []) {
        const sIdx = state.subtasks.findIndex((x) => x.id === sub.id);
        const sPrev = sIdx >= 0 ? Number(state.subtasks[sIdx].version) || 1 : 0;
        const sRec = {
          id: sub.id,
          taskId: task.id,
          title: sub.title,
          isCompleted: Boolean(sub.isCompleted),
          orderIdx: sub.orderIdx,
          version: sPrev + 1,
          deviceId: devId,
          updatedAt: now,
          deletedAt: null,
        };
        if (sIdx >= 0) state.subtasks[sIdx] = sRec;
        else state.subtasks.push(sRec);
      }
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', task.id, 'UPSERT', task);
      }
      return;
    }
    try {
      db.runSync(
        `INSERT OR REPLACE INTO tasks (
          id, subject_id, title, deadline_date, priority, is_completed, created_at, version, device_id, updated_at, deleted_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          COALESCE((SELECT version + 1 FROM tasks WHERE id = ?), 1),
          ?, ?, NULL
        );`,
        [
          task.id,
          task.subjectId || null,
          task.title,
          task.deadlineDate,
          task.priority,
          task.isCompleted ? 1 : 0,
          task.createdAt || now,
          task.id,
          devId,
          now,
        ]
      );

      // Clean up orphaned subtasks removed from the task
      if (task.subtasks && task.subtasks.length > 0) {
        const placeholders = task.subtasks.map(() => '?').join(',');
        db.runSync(
          `UPDATE subtasks SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ?
           WHERE task_id = ? AND id NOT IN (${placeholders}) AND deleted_at IS NULL;`,
          [now, now, devId, task.id, ...task.subtasks.map((s) => s.id)]
        );

        // Upsert existing subtasks
        for (const sub of task.subtasks) {
          db.runSync(
            `INSERT OR REPLACE INTO subtasks (
              id, task_id, title, is_completed, order_idx, version, device_id, updated_at, deleted_at
            ) VALUES (
              ?, ?, ?, ?, ?,
              COALESCE((SELECT version + 1 FROM subtasks WHERE id = ?), 1),
              ?, ?, NULL
            );`,
            [sub.id, task.id, sub.title, sub.isCompleted ? 1 : 0, sub.orderIdx, sub.id, devId, now]
          );
        }
      } else {
        db.runSync(
          `UPDATE subtasks SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ?
           WHERE task_id = ? AND deleted_at IS NULL;`,
          [now, now, devId, task.id]
        );
      }

      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', task.id, 'UPSERT', task);
      }
    } catch (err) {
      console.warn('Failed to save task to SQLite:', err);
    }
  }

  /**
   * Soft-delete task and all its subtasks
   */
  static deleteTask(taskId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.subtasks = state.subtasks.map((s) =>
        s.taskId === taskId
          ? { ...s, deletedAt: now, updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      state.tasks = state.tasks.map((t) =>
        t.id === taskId
          ? { ...t, deletedAt: now, updatedAt: now, version: (Number(t.version) || 1) + 1, deviceId: devId }
          : t
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', taskId, 'DELETE', { id: taskId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE subtasks SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE task_id = ?;`,
        [now, now, devId, taskId]
      );
      db.runSync(
        `UPDATE tasks SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, taskId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', taskId, 'DELETE', { id: taskId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete task from SQLite:', err);
    }
  }

  /**
   * Soft-delete single subtask
   */
  static deleteSubtask(subtaskId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.subtasks = state.subtasks.map((s) =>
        s.id === subtaskId
          ? { ...s, deletedAt: now, updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtaskId, 'DELETE', { id: subtaskId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE subtasks SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, subtaskId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtaskId, 'DELETE', { id: subtaskId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete subtask from SQLite:', err);
    }
  }

  /**
   * Save or insert single subtask
   */
  static saveSubtask(subtask: Subtask, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.subtasks.findIndex((s) => s.id === subtask.id);
      const prev = idx >= 0 ? Number(state.subtasks[idx].version) || 1 : 0;
      const rec = {
        ...subtask,
        isCompleted: Boolean(subtask.isCompleted),
        version: prev + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.subtasks[idx] = rec;
      else state.subtasks.push(rec);
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtask.id, 'UPSERT', subtask);
      }
      return;
    }
    try {
      db.runSync(
        `INSERT OR REPLACE INTO subtasks (
          id, task_id, title, is_completed, order_idx, version, device_id, updated_at, deleted_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          COALESCE((SELECT version + 1 FROM subtasks WHERE id = ?), 1),
          ?, ?, NULL
        );`,
        [subtask.id, subtask.taskId, subtask.title, subtask.isCompleted ? 1 : 0, subtask.orderIdx, subtask.id, devId, now]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtask.id, 'UPSERT', subtask);
      }
    } catch (err) {
      console.warn('Failed to save subtask to SQLite:', err);
    }
  }

  /**
   * Update task completion status directly
   */
  static updateTaskCompletion(taskId: number, isCompleted: boolean, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.tasks = state.tasks.map((t) =>
        t.id === taskId
          ? { ...t, isCompleted: Boolean(isCompleted), updatedAt: now, version: (Number(t.version) || 1) + 1, deviceId: devId }
          : t
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', taskId, 'UPSERT', { id: taskId, isCompleted });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE tasks SET is_completed = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [isCompleted ? 1 : 0, now, devId, taskId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('tasks', taskId, 'UPSERT', { id: taskId, isCompleted });
      }
    } catch (err) {
      console.warn('Failed to update task completion in SQLite:', err);
    }
  }

  /**
   * Update subtask completion status directly
   */
  static updateSubtaskCompletion(subtaskId: number, isCompleted: boolean, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.subtasks = state.subtasks.map((s) =>
        s.id === subtaskId
          ? { ...s, isCompleted: Boolean(isCompleted), updatedAt: now, version: (Number(s.version) || 1) + 1, deviceId: devId }
          : s
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtaskId, 'UPSERT', { id: subtaskId, isCompleted });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE subtasks SET is_completed = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [isCompleted ? 1 : 0, now, devId, subtaskId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('subtasks', subtaskId, 'UPSERT', { id: subtaskId, isCompleted });
      }
    } catch (err) {
      console.warn('Failed to update subtask completion in SQLite:', err);
    }
  }

  /**
   * Load all exams (excluding soft-deleted)
   */
  static loadExams(): ExamWithSubject[] {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const activeSubjects = new Map(
        state.subjects.filter((s) => !s.deletedAt).map((s) => [s.id, s])
      );
      return state.exams
        .filter((e) => !e.deletedAt)
        .sort((a, b) => String(a.examDate || '').localeCompare(String(b.examDate || '')))
        .map((r) => {
          const sub = r.subjectId ? activeSubjects.get(r.subjectId) : undefined;
          return {
            id: r.id,
            subjectId: r.subjectId,
            title: r.title,
            examDate: r.examDate,
            daysLeft: calculateDaysLeft(r.examDate),
            subject: sub
              ? {
                  id: sub.id,
                  name: sub.name,
                  room: '',
                  color: sub.color || '#2563EB',
                  bgColor: '#DBEAFE',
                  initial: sub.name ? sub.name.charAt(0) : 'U',
                }
              : undefined,
          };
        });
    }
    try {
      const rows = db.getAllSync<any>(`
        SELECT 
          e.id, e.subject_id as subjectId, e.title, e.exam_date as examDate,
          sub.id as sub_id, sub.name as sub_name, sub.color as sub_color
        FROM exams e
        LEFT JOIN subjects sub ON e.subject_id = sub.id
        WHERE e.deleted_at IS NULL AND (sub.deleted_at IS NULL OR sub.id IS NULL)
        ORDER BY e.exam_date ASC;
      `);

      return rows.map((r) => {
        const diffDays = calculateDaysLeft(r.examDate);

        return {
          id: r.id,
          subjectId: r.subjectId,
          title: r.title,
          examDate: r.examDate,
          daysLeft: diffDays,
          subject: r.sub_id
            ? {
                id: r.sub_id,
                name: r.sub_name,
                room: '',
                color: r.sub_color || '#2563EB',
                bgColor: '#DBEAFE',
                initial: r.sub_name ? r.sub_name.charAt(0) : 'U',
              }
            : undefined,
        };
      });
    } catch (err) {
      console.warn('Failed to load exams from SQLite:', err);
      return [];
    }
  }

  /**
   * Save exam
   */
  static saveExam(exam: ExamWithSubject, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.exams.findIndex((e) => e.id === exam.id);
      const prev = idx >= 0 ? Number(state.exams[idx].version) || 1 : 0;
      const rec = {
        id: exam.id,
        subjectId: exam.subjectId ?? null,
        title: exam.title,
        examDate: exam.examDate,
        version: prev + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.exams[idx] = rec;
      else state.exams.push(rec);
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('exams', exam.id, 'UPSERT', exam);
      }
      return;
    }
    try {
      db.runSync(
        `INSERT OR REPLACE INTO exams (
          id, subject_id, title, exam_date, version, device_id, updated_at, deleted_at
        ) VALUES (
          ?, ?, ?, ?,
          COALESCE((SELECT version + 1 FROM exams WHERE id = ?), 1),
          ?, ?, NULL
        );`,
        [exam.id, exam.subjectId || null, exam.title, exam.examDate, exam.id, devId, now]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('exams', exam.id, 'UPSERT', exam);
      }
    } catch (err) {
      console.warn('Failed to save exam to SQLite:', err);
    }
  }

  /**
   * Soft-delete exam
   */
  static deleteExam(examId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.exams = state.exams.map((e) =>
        e.id === examId
          ? { ...e, deletedAt: now, updatedAt: now, version: (Number(e.version) || 1) + 1, deviceId: devId }
          : e
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('exams', examId, 'DELETE', { id: examId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE exams SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, examId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('exams', examId, 'DELETE', { id: examId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete exam from SQLite:', err);
    }
  }

  /**
   * Load all notes with joined subject (excluding soft-deleted)
   */
  static loadNotes(): NoteWithSubject[] {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const activeSubjects = new Map(
        state.subjects.filter((s) => !s.deletedAt).map((s) => [s.id, s])
      );
      return state.notes
        .filter((n) => !n.deletedAt)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((r) => {
          const sub = r.subjectId ? activeSubjects.get(r.subjectId) : undefined;
          return {
            id: r.id,
            subjectId: r.subjectId,
            date: r.date,
            content: r.content,
            createdAt: r.createdAt,
            subject: sub
              ? {
                  id: sub.id,
                  name: sub.name,
                  room: '',
                  color: sub.color || '#2563EB',
                  bgColor: sub.bgColor || '#DBEAFE',
                  initial: sub.initial || 'M',
                }
              : undefined,
          };
        });
    }
    try {
      const rows = db.getAllSync<any>(`
        SELECT 
          n.id, n.subject_id as subjectId, n.date, n.content, n.created_at as createdAt,
          sub.id as sub_id, sub.name as sub_name, sub.color as sub_color, sub.bg_color as sub_bgColor, sub.initial as sub_initial
        FROM notes n
        LEFT JOIN subjects sub ON n.subject_id = sub.id
        WHERE n.deleted_at IS NULL AND (sub.deleted_at IS NULL OR sub.id IS NULL)
        ORDER BY n.id DESC;
      `);

      return rows.map((r) => ({
        id: r.id,
        subjectId: r.subjectId,
        date: r.date,
        content: r.content,
        createdAt: r.createdAt,
        subject: r.sub_id
          ? {
              id: r.sub_id,
              name: r.sub_name,
              room: '',
              color: r.sub_color || '#2563EB',
              bgColor: r.sub_bgColor || '#DBEAFE',
              initial: r.sub_initial || 'M',
            }
          : undefined,
      }));
    } catch (err) {
      console.warn('Failed to load notes from SQLite:', err);
      return [];
    }
  }

  /**
   * Save note
   */
  static saveNote(note: NoteWithSubject, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const idx = state.notes.findIndex((n) => n.id === note.id);
      const prev = idx >= 0 ? Number(state.notes[idx].version) || 1 : 0;
      const rec = {
        id: note.id,
        subjectId: note.subjectId ?? null,
        date: note.date,
        content: note.content,
        createdAt: note.createdAt || now,
        version: prev + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      if (idx >= 0) state.notes[idx] = rec;
      else state.notes.push(rec);
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('notes', note.id, 'UPSERT', note);
      }
      return;
    }
    try {
      db.runSync(
        `INSERT OR REPLACE INTO notes (
          id, subject_id, date, content, created_at, version, device_id, updated_at, deleted_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          COALESCE((SELECT version + 1 FROM notes WHERE id = ?), 1),
          ?, ?, NULL
        );`,
        [note.id, note.subjectId ?? null, note.date, note.content, note.createdAt, note.id, devId, now]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('notes', note.id, 'UPSERT', note);
      }
    } catch (err) {
      console.warn('Failed to save note to SQLite:', err);
    }
  }

  /**
   * Soft-delete note
   */
  static deleteNote(noteId: number, source: MutationSource = 'user'): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.notes = state.notes.map((n) =>
        n.id === noteId
          ? { ...n, deletedAt: now, updatedAt: now, version: (Number(n.version) || 1) + 1, deviceId: devId }
          : n
      );
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('notes', noteId, 'DELETE', { id: noteId, deleted_at: now });
      }
      return;
    }
    try {
      db.runSync(
        `UPDATE notes SET deleted_at = ?, updated_at = ?, version = version + 1, device_id = ? WHERE id = ?;`,
        [now, now, devId, noteId]
      );
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('notes', noteId, 'DELETE', { id: noteId, deleted_at: now });
      }
    } catch (err) {
      console.warn('Failed to delete note from SQLite:', err);
    }
  }

  /**
   * Load user profile from SQLite (excluding soft-deleted)
   */
  static loadUserProfile(): {
    name: string;
    username?: string;
    school: string;
    grade: string;
    currentLevel: number;
    levelTitle: string;
    currentExp: number;
    maxExp: number;
    streakDays: number;
    lastActiveDate: string;
    hasCompletedOnboarding: boolean;
  } | null {
    const db = tryGetDb();
    if (!db) {
      const p = readWebDb().user_profile;
      if (!p || p.deletedAt) return null;
      return {
        name: p.name || '',
        username: p.username || '',
        school: p.school || '',
        grade: p.grade || '',
        currentLevel: p.currentLevel || 1,
        levelTitle: p.levelTitle || 'Pelajar Baru',
        currentExp: p.currentExp || 0,
        maxExp: p.maxExp || 100,
        streakDays: p.streakDays || 0,
        lastActiveDate: p.lastActiveDate || '',
        hasCompletedOnboarding: Boolean(p.hasCompletedOnboarding),
      };
    }
    try {
      const row = db.getFirstSync<any>('SELECT * FROM user_profile WHERE id = 1 AND deleted_at IS NULL;');
      if (!row) return null;
      return {
        name: row.name || '',
        username: row.username || '',
        school: row.school || '',
        grade: row.grade || '',
        currentLevel: row.current_level || 1,
        levelTitle: row.level_title || 'Pelajar Baru',
        currentExp: row.current_exp || 0,
        maxExp: row.max_exp || 100,
        streakDays: row.streak_days || 0,
        lastActiveDate: row.last_active_date || '',
        hasCompletedOnboarding: Boolean(row.has_completed_onboarding),
      };
    } catch (err) {
      console.warn('Failed to load user profile from SQLite:', err);
      return null;
    }
  }

  /**
   * Save user profile to SQLite
   */
  static saveUserProfile(
    profile: {
      name: string;
      username?: string;
      school?: string;
      grade?: string;
      currentLevel?: number;
      levelTitle?: string;
      currentExp?: number;
      maxExp?: number;
      streakDays?: number;
      lastActiveDate?: string;
      hasCompletedOnboarding?: boolean;
    },
    source: MutationSource = 'user'
  ): void {
    const now = nowUtcIso();
    const devId = getDeviceIdSync();
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const prevVersion = Number(state.user_profile?.version) || 0;
      state.user_profile = {
        id: 1,
        name: profile.name,
        username: profile.username ?? state.user_profile?.username ?? '',
        school: profile.school || '',
        grade: profile.grade || '',
        currentLevel: profile.currentLevel ?? 1,
        levelTitle: profile.levelTitle || 'Pelajar Baru',
        currentExp: profile.currentExp ?? 0,
        maxExp: profile.maxExp ?? 100,
        streakDays: profile.streakDays ?? 0,
        lastActiveDate: profile.lastActiveDate || '',
        hasCompletedOnboarding: Boolean(profile.hasCompletedOnboarding),
        version: prevVersion + 1,
        deviceId: devId,
        updatedAt: now,
        deletedAt: null,
      };
      writeWebDb(state);
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('user_profile', 1, 'UPSERT', profile);
      }
      return;
    }
    try {
      try {
        db.runSync(
          `INSERT OR REPLACE INTO user_profile (
            id, name, username, school, grade, current_level, level_title, current_exp, max_exp, streak_days, last_active_date, has_completed_onboarding,
            version, device_id, updated_at, deleted_at
          ) VALUES (
            1, ?, COALESCE(?, (SELECT username FROM user_profile WHERE id = 1), ''), ?, ?, ?, ?, ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM user_profile WHERE id = 1), 1),
            ?, ?, NULL
          );`,
          [
            profile.name,
            profile.username ?? null,
            profile.school || '',
            profile.grade || '',
            profile.currentLevel ?? 1,
            profile.levelTitle || 'Pelajar Baru',
            profile.currentExp ?? 0,
            profile.maxExp ?? 100,
            profile.streakDays ?? 0,
            profile.lastActiveDate || '',
            profile.hasCompletedOnboarding ? 1 : 0,
            devId,
            now,
          ]
        );
      } catch {
        db.runSync(
          `INSERT OR REPLACE INTO user_profile (
            id, name, school, grade, current_level, level_title, current_exp, max_exp, streak_days, last_active_date, has_completed_onboarding,
            version, device_id, updated_at, deleted_at
          ) VALUES (
            1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
            COALESCE((SELECT version + 1 FROM user_profile WHERE id = 1), 1),
            ?, ?, NULL
          );`,
          [
            profile.name,
            profile.school || '',
            profile.grade || '',
            profile.currentLevel ?? 1,
            profile.levelTitle || 'Pelajar Baru',
            profile.currentExp ?? 0,
            profile.maxExp ?? 100,
            profile.streakDays ?? 0,
            profile.lastActiveDate || '',
            profile.hasCompletedOnboarding ? 1 : 0,
            devId,
            now,
          ]
        );
      }
      if (source !== 'sync') {
        OfflineSyncQueueService.enqueue('user_profile', 1, 'UPSERT', profile);
      }
    } catch (err) {
      console.warn('Failed to save user profile to SQLite:', err);
    }
  }

  /**
   * Centralized helper to increment EXP and update daily activity streak in SQLite
   */
  static recordExpAndActivity(expGained: number): void {
    try {
      const profile = this.loadUserProfile();
      if (!profile) return;
      const today = getDateOnlyString();
      let currentExp = profile.currentExp + expGained;
      let currentLevel = profile.currentLevel;
      let maxExp = profile.maxExp;
      let levelTitle = profile.levelTitle;

      while (currentExp >= maxExp) {
        currentExp -= maxExp;
        currentLevel += 1;
        maxExp = Math.round(maxExp * 1.3);
        if (currentLevel === 2) levelTitle = 'Pelajar Rajin';
        else if (currentLevel === 3) levelTitle = 'Kutu Buku';
        else if (currentLevel === 4) levelTitle = 'Master Belajar';
        else if (currentLevel >= 5) levelTitle = 'Wisudawan';
      }

      let streakDays = profile.streakDays;
      if (!profile.lastActiveDate) {
        streakDays = 1;
      } else if (profile.lastActiveDate !== today) {
        const [y1, m1, d1] = profile.lastActiveDate.split('-').map(Number);
        const [y2, m2, d2] = today.split('-').map(Number);
        const prevUTC = Date.UTC(y1, m1 - 1, d1);
        const todayUTC = Date.UTC(y2, m2 - 1, d2);
        const diff = Math.round((todayUTC - prevUTC) / (1000 * 60 * 60 * 24));
        if (diff === 1) streakDays += 1;
        else if (diff > 1) streakDays = 1;
      }

      this.saveUserProfile({
        ...profile,
        currentExp,
        currentLevel,
        maxExp,
        levelTitle,
        streakDays,
        lastActiveDate: today,
      });
    } catch (err) {
      console.warn('Failed to record EXP and activity in SQLite:', err);
    }
  }

  /**
   * Transactional atomic restore for backup data
   */
  static restoreAllData(data: {
    profile?: any;
    subjects?: Subject[];
    schedules?: ScheduleWithSubject[];
    tasks?: TaskWithSubtasks[];
    exams?: ExamWithSubject[];
    notes?: NoteWithSubject[];
  }): boolean {
    const db = tryGetDb();
    try {
      if (db) db.execSync('BEGIN TRANSACTION;');

      if (data.profile && typeof data.profile.name === 'string') {
        this.saveUserProfile(data.profile);
      }

      if (Array.isArray(data.subjects)) {
        for (const s of data.subjects) {
          if (s && typeof s.name === 'string') {
            this.saveSubject(s);
          }
        }
      }

      if (Array.isArray(data.schedules)) {
        for (const sch of data.schedules) {
          if (sch && typeof sch.dayOfWeek === 'string') {
            this.saveSchedule(sch);
          }
        }
      }

      if (Array.isArray(data.tasks)) {
        for (const t of data.tasks) {
          if (t && typeof t.title === 'string') {
            this.saveTask(t);
          }
        }
      }

      if (Array.isArray(data.exams)) {
        for (const e of data.exams) {
          if (e && typeof e.title === 'string') {
            this.saveExam(e);
          }
        }
      }

      if (Array.isArray(data.notes)) {
        for (const n of data.notes) {
          if (n && typeof n.content === 'string') {
            this.saveNote(n);
          }
        }
      }

      if (db) db.execSync('COMMIT;');
      return true;
    } catch (err) {
      try {
        if (db) db.execSync('ROLLBACK;');
      } catch (rbErr) {}
      console.warn('Failed to restore data transactionally:', err);
      return false;
    }
  }

  // ==========================================
  // AUTHENTICATION & SESSION MANAGEMENT
  // ==========================================

  /**
   * Check if any user account is already registered on this device (Single-User Model).
   */
  static hasExistingAccount(): boolean {
    const db = tryGetDb();
    if (!db) {
      return Boolean(readWebDb().user_account);
    }
    try {
      const row = db.getFirstSync<any>('SELECT COUNT(*) as count FROM user_accounts;');
      return Boolean(row && row.count > 0);
    } catch {
      return false;
    }
  }

  /**
   * Retrieves the first existing account on the device (for single-user status and migration).
   */
  static getFirstAccount(): AuthUser | null {
    const db = tryGetDb();
    if (!db) {
      const acc = readWebDb().user_account;
      if (!acc) return null;
      return {
        id: acc.id,
        name: acc.name,
        email: acc.email,
        needsCredentials: Boolean(acc.needs_credentials),
        authProvider: acc.auth_provider === 'google' ? 'google' : 'email',
        avatarUrl: acc.avatar_url || '',
        createdAt: acc.created_at,
      };
    }
    try {
      const row = db.getFirstSync<any>('SELECT * FROM user_accounts LIMIT 1;');
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        needsCredentials: Boolean(row.needs_credentials),
        authProvider: row.auth_provider === 'google' ? 'google' : 'email',
        avatarUrl: row.avatar_url || '',
        createdAt: row.created_at,
      };
    } catch {
      return null;
    }
  }

  /**
   * Checks current local rate-limiting state (5 failed attempts -> 30s lockout).
   */
  static checkRateLimit(): { isLocked: boolean; retryAfterSeconds: number } {
    const db = tryGetDb();
    if (!db) {
      const row = readWebDb().auth_rate_limit;
      const now = Date.now();
      if (now < row.locked_until_ms) {
        return { isLocked: true, retryAfterSeconds: Math.ceil((row.locked_until_ms - now) / 1000) };
      }
      if (row.failed_attempts >= 5 && now >= row.locked_until_ms) {
        this.resetRateLimit();
      }
      return { isLocked: false, retryAfterSeconds: 0 };
    }
    try {
      const row = db.getFirstSync<any>(
        'SELECT failed_attempts, locked_until_ms FROM auth_rate_limit WHERE id = 1;'
      );
      if (!row) return { isLocked: false, retryAfterSeconds: 0 };

      const now = Date.now();
      if (now < row.locked_until_ms) {
        const retryAfterSeconds = Math.ceil((row.locked_until_ms - now) / 1000);
        return { isLocked: true, retryAfterSeconds };
      }

      if (row.failed_attempts >= 5 && now >= row.locked_until_ms) {
        this.resetRateLimit();
      }
      return { isLocked: false, retryAfterSeconds: 0 };
    } catch {
      return { isLocked: false, retryAfterSeconds: 0 };
    }
  }

  /**
   * Records a failed login attempt and applies a 30s lockout when reaching 5 attempts.
   */
  static recordFailedAttempt(): void {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      const next = (Number(state.auth_rate_limit.failed_attempts) || 0) + 1;
      state.auth_rate_limit = {
        failed_attempts: next,
        locked_until_ms: next >= 5 ? Date.now() + 30000 : 0,
      };
      writeWebDb(state);
      return;
    }
    try {
      const row = db.getFirstSync<any>(
        'SELECT failed_attempts FROM auth_rate_limit WHERE id = 1;'
      );
      const current = row ? Number(row.failed_attempts) || 0 : 0;
      const next = current + 1;
      const lockUntil = next >= 5 ? Date.now() + 30000 : 0;

      db.runSync(
        `INSERT OR REPLACE INTO auth_rate_limit (id, failed_attempts, locked_until_ms)
         VALUES (1, ?, ?);`,
        [next, lockUntil]
      );
    } catch (err) {
      console.warn('Failed to record failed auth attempt:', err);
    }
  }

  /**
   * Resets the rate limiting counter upon successful authentication.
   */
  static resetRateLimit(): void {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.auth_rate_limit = { failed_attempts: 0, locked_until_ms: 0 };
      writeWebDb(state);
      return;
    }
    try {
      db.runSync(
        'INSERT OR REPLACE INTO auth_rate_limit (id, failed_attempts, locked_until_ms) VALUES (1, 0, 0);'
      );
    } catch (err) {
      console.warn('Failed to reset rate limit:', err);
    }
  }

  /**
   * Explicitly clears the local device account & session so a student can register
   * a fresh account on this device/browser after confirming they want to switch.
   */
  static async resetDeviceAccount(): Promise<void> {
    try {
      await SecureStorageAdapter.removeItem('auth_session_token');
    } catch (secErr) {
      console.warn('SecureStore remove error on resetDeviceAccount:', secErr);
    }

    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.user_account = null;
      state.active_session = null;
      state.user_profile = null;
      state.auth_rate_limit = { failed_attempts: 0, locked_until_ms: 0 };
      writeWebDb(state);
      return;
    }

    try {
      db.execSync('BEGIN TRANSACTION;');
      db.runSync('DELETE FROM active_sessions;');
      db.runSync('DELETE FROM user_accounts;');
      db.runSync('DELETE FROM user_profile;');
      db.runSync('DELETE FROM auth_rate_limit;');
      db.execSync('COMMIT;');
    } catch (err) {
      try {
        db.execSync('ROLLBACK;');
      } catch {}
      console.warn('resetDeviceAccount SQLite error:', err);
    }
  }

  /**
   * Registers a new user account with Defense-in-Depth validation and hardware session token.
   */
  static async registerUser(
    name: string,
    email: string,
    password: string
  ): Promise<AuthActionResult> {
    try {
      const db = tryGetDb();

      // 1. Single-User Enforcement
      const existingAccount = db
        ? db.getFirstSync<any>('SELECT id, needs_credentials FROM user_accounts ORDER BY id ASC LIMIT 1;')
        : readWebDb().user_account;
      if (existingAccount) {
        if (existingAccount.needs_credentials === 1) {
          return {
            ok: false,
            error: 'Akun di perangkat ini belum diamankan. Silakan lengkapi email dan kata sandi.',
          };
        }
        return {
          ok: false,
          error: 'Perangkat ini sudah memiliki akun terdaftar. MyAsisten dirancang untuk 1 pengguna per perangkat.',
        };
      }

      // 2. Defense-in-Depth Input Validation
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2 || cleanName.length > 60) {
        return { ok: false, error: 'Nama harus antara 2 hingga 60 karakter.' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
        return { ok: false, error: 'Format email tidak valid (maksimal 254 karakter).' };
      }
      if (isDisposableEmail(cleanEmail)) {
        return {
          ok: false,
          error: 'Email sementara (temp mail) tidak diizinkan. Gunakan email pribadi atau sekolah.',
        };
      }
      if (password.length < 8 || password.length > 128) {
        return { ok: false, error: 'Kata sandi harus antara 8 hingga 128 karakter.' };
      }
      if (COMMON_PASSWORDS.has(password.toLowerCase())) {
        return {
          ok: false,
          error: 'Kata sandi terlalu mudah ditebak. Gunakan kombinasi huruf dan angka.',
        };
      }

      // 3. Salt & Hash
      const salt = generateSalt();
      const hash = await hashPasswordWithSalt(password, salt);
      const nowIso = new Date().toISOString();
      let userId = 1;

      if (!db) {
        const state = readWebDb();
        state.user_account = {
          id: 1,
          name: cleanName,
          email: cleanEmail,
          password_hash: hash,
          salt,
          needs_credentials: 0,
          auth_provider: 'email',
          avatar_url: '',
          created_at: nowIso,
          last_login: nowIso,
        };
        const rawToken = generateSessionToken();
        const tokenHash = await hashString(rawToken);
        await SecureStorageAdapter.setItem('auth_session_token', rawToken);
        state.active_session = { user_id: 1, token_hash: tokenHash, logged_in_at: nowIso };
        writeWebDb(state);

        this.saveUserProfile({
          name: cleanName,
          hasCompletedOnboarding: false,
        });

        return {
          ok: true,
          user: {
            id: 1,
            name: cleanName,
            email: cleanEmail,
            needsCredentials: false,
            authProvider: 'email',
            createdAt: nowIso,
          },
        };
      }

      try {
        db.runSync(
          `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at, last_login)
           VALUES (?, ?, ?, ?, 0, ?, ?);`,
          [cleanName, cleanEmail, hash, salt, nowIso, nowIso]
        );
      } catch (insertErr: any) {
        const errMsg = String(insertErr?.message || insertErr);
        if (errMsg.includes('UNIQUE constraint failed: user_accounts.email')) {
          return {
            ok: false,
            error: 'Email ini sudah terdaftar. Silakan gunakan email lain atau masuk ke akunmu.',
          };
        }
        return {
          ok: false,
          error: 'Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.',
        };
      }

      const inserted = db.getFirstSync<any>(
        'SELECT id FROM user_accounts WHERE email = ? COLLATE NOCASE;',
        [cleanEmail]
      );
      userId = inserted ? inserted.id : 1;

      // 4. Generate Hardware Keystore Session
      const rawToken = generateSessionToken();
      const tokenHash = await hashString(rawToken);
      try {
        await SecureStorageAdapter.setItem('auth_session_token', rawToken);
      } catch (secErr) {
        console.warn('SecureStore error saving session token:', secErr);
      }

      db.runSync(
        `INSERT OR REPLACE INTO active_sessions (id, user_id, token_hash, logged_in_at)
         VALUES (1, ?, ?, ?);`,
        [userId, tokenHash, nowIso]
      );

      // Keep legacy user_profile synced for offline profile compatibility
      this.saveUserProfile({
        name: cleanName,
        hasCompletedOnboarding: false,
      });

      return {
        ok: true,
        user: {
          id: userId,
          name: cleanName,
          email: cleanEmail,
          needsCredentials: false,
          createdAt: nowIso,
        },
      };
    } catch (err) {
      console.warn('registerUser exception:', err);
      return {
        ok: false,
        error: 'Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.',
      };
    }
  }

  /**
   * Authenticates user with rate-limiting, timing-safe compare, and anti-enumeration.
   */
  static async authenticateUser(
    email: string,
    password: string
  ): Promise<AuthActionResult> {
    try {
      // 1. Check Rate Limit
      const rateLimit = this.checkRateLimit();
      if (rateLimit.isLocked) {
        return {
          ok: false,
          error: `Terlalu banyak percobaan gagal. Silakan tunggu ${rateLimit.retryAfterSeconds} detik sebelum mencoba lagi.`,
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        };
      }

      // 2. Defense-in-Depth Non-Empty Validation
      const cleanEmail = email.trim().toLowerCase();
      if (cleanEmail.length === 0 || password.length === 0) {
        return { ok: false, error: 'Email dan kata sandi tidak boleh kosong.' };
      }

      // 3. Query Account
      const db = tryGetDb();
      const row = db
        ? db.getFirstSync<any>(
            'SELECT * FROM user_accounts WHERE email = ? COLLATE NOCASE;',
            [cleanEmail]
          )
        : (() => {
            const acc = readWebDb().user_account;
            return acc && acc.email.toLowerCase() === cleanEmail ? acc : null;
          })();

      // Account migration check
      if (row && Number(row.needs_credentials) === 1) {
        return {
          ok: false,
          error: 'Akun ini belum memiliki kata sandi. Silakan lengkapi kredensial terlebih dahulu.',
          user: {
            id: row.id,
            name: row.name,
            email: row.email,
            needsCredentials: true,
            createdAt: row.created_at,
          },
        };
      }

      // Google-only account check (registered via Google without local password)
      if (row && row.auth_provider === 'google' && (!row.password_hash || !row.salt)) {
        return {
          ok: false,
          code: 'GOOGLE_ONLY_ACCOUNT',
          error:
            'Akun ini terdaftar menggunakan Google. Silakan tekan tombol "Masuk dengan Google" di bawah.',
        };
      }

      // User not found (anti-enumeration error)
      if (!row || !row.password_hash || !row.salt) {
        this.recordFailedAttempt();
        return {
          ok: false,
          error: 'Email atau kata sandi salah. Silakan periksa kembali.',
        };
      }

      // 4. Timing-Safe Password Verification (PBKDF2-HMAC-SHA256 + legacy SHA-256 migration)
      const isMatch = await verifyPasswordWithSalt(password, row.salt, row.password_hash);

      if (!isMatch) {
        this.recordFailedAttempt();
        return {
          ok: false,
          error: 'Email atau kata sandi salah. Silakan periksa kembali.',
        };
      }

      // Transparently upgrade legacy single-pass SHA-256 hashes to PBKDF2-HMAC-SHA256 on login
      if (isLegacyPasswordHash(row.password_hash)) {
        const upgradedSalt = generateSalt();
        const upgradedHash = await hashPasswordWithSalt(password, upgradedSalt);
        if (!db) {
          const state = readWebDb();
          if (state.user_account && state.user_account.id === row.id) {
            state.user_account = {
              ...state.user_account,
              salt: upgradedSalt,
              password_hash: upgradedHash,
            };
            writeWebDb(state);
          }
        } else {
          db.runSync(
            'UPDATE user_accounts SET password_hash = ?, salt = ? WHERE id = ?;',
            [upgradedHash, upgradedSalt, row.id]
          );
        }
      }

      // 5. Success -> Reset Rate Limit & Establish Session
      this.resetRateLimit();
      const nowIso = new Date().toISOString();
      const rawToken = generateSessionToken();
      const tokenHash = await hashString(rawToken);
      try {
        await SecureStorageAdapter.setItem('auth_session_token', rawToken);
      } catch (secErr) {
        console.warn('SecureStore error saving session token:', secErr);
      }

      if (!db) {
        const state = readWebDb();
        if (state.user_account) {
          state.user_account.last_login = nowIso;
        }
        state.active_session = { user_id: row.id, token_hash: tokenHash, logged_in_at: nowIso };
        writeWebDb(state);
      } else {
        db.runSync('UPDATE user_accounts SET last_login = ? WHERE id = ?;', [
          nowIso,
          row.id,
        ]);

        db.runSync(
          `INSERT OR REPLACE INTO active_sessions (id, user_id, token_hash, logged_in_at)
           VALUES (1, ?, ?, ?);`,
          [row.id, tokenHash, nowIso]
        );
      }

      // Sync legacy profile
      this.saveUserProfile({
        name: row.name,
        hasCompletedOnboarding: true,
      });

      return {
        ok: true,
        user: {
          id: row.id,
          name: row.name,
          email: row.email,
          needsCredentials: Boolean(row.needs_credentials),
          createdAt: row.created_at,
        },
      };
    } catch (err) {
      console.warn('authenticateUser exception:', err);
      return {
        ok: false,
        error: 'Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.',
      };
    }
  }

  /**
   * Completes credentials for migrated accounts (needs_credentials = 1).
   */
  static async completeUserCredentials(
    userId: number,
    email: string,
    password: string
  ): Promise<AuthActionResult> {
    try {
      const db = getDb();
      const cleanEmail = email.trim().toLowerCase();

      // Validation
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
        return { ok: false, error: 'Format email tidak valid (maksimal 254 karakter).' };
      }
      if (isDisposableEmail(cleanEmail)) {
        return {
          ok: false,
          error: 'Email sementara (temp mail) tidak diizinkan. Gunakan email pribadi atau sekolah.',
        };
      }
      if (password.length < 8 || password.length > 128) {
        return { ok: false, error: 'Kata sandi harus antara 8 hingga 128 karakter.' };
      }
      if (COMMON_PASSWORDS.has(password.toLowerCase())) {
        return {
          ok: false,
          error: 'Kata sandi terlalu mudah ditebak. Gunakan kombinasi huruf dan angka.',
        };
      }

      // Check if duplicate with another user
      const duplicate = db.getFirstSync<any>(
        'SELECT id FROM user_accounts WHERE email = ? COLLATE NOCASE AND id != ?;',
        [cleanEmail, userId]
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Email ini sudah terdaftar. Silakan gunakan email lain.',
        };
      }

      const salt = generateSalt();
      const hash = await hashPasswordWithSalt(password, salt);
      const nowIso = new Date().toISOString();

      db.runSync(
        `UPDATE user_accounts
         SET email = ?, password_hash = ?, salt = ?, needs_credentials = 0, last_login = ?
         WHERE id = ?;`,
        [cleanEmail, hash, salt, nowIso, userId]
      );

      const updated = db.getFirstSync<any>(
        'SELECT * FROM user_accounts WHERE id = ?;',
        [userId]
      );

      return {
        ok: true,
        user: {
          id: userId,
          name: updated?.name || 'Siswa',
          email: cleanEmail,
          needsCredentials: false,
          createdAt: updated?.created_at || nowIso,
        },
      };
    } catch (err) {
      console.warn('completeUserCredentials exception:', err);
      return {
        ok: false,
        error: 'Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.',
      };
    }
  }

  /**
   * Retrieves the currently active authenticated user by verifying the SecureStore token.
   */
  static async getActiveSessionUser(): Promise<AuthUser | null> {
    try {
      let rawToken: string | null = null;
      try {
        rawToken = await SecureStorageAdapter.getItem('auth_session_token');
      } catch (secErr) {
        console.warn('SecureStore getItemAsync error:', secErr);
      }

      if (!rawToken) return null;

      const tokenHash = await hashString(rawToken);
      const db = tryGetDb();
      if (!db) {
        const state = readWebDb();
        if (
          !state.active_session ||
          !state.user_account ||
          state.active_session.token_hash !== tokenHash ||
          state.active_session.user_id !== state.user_account.id
        ) {
          return null;
        }
        const acc = state.user_account;
        return {
          id: acc.id,
          name: acc.name,
          email: acc.email,
          needsCredentials: Boolean(acc.needs_credentials),
          authProvider: acc.auth_provider === 'google' ? 'google' : 'email',
          avatarUrl: acc.avatar_url || '',
          createdAt: acc.created_at,
        };
      }
      const row = db.getFirstSync<any>(
        `SELECT u.*
         FROM active_sessions s
         JOIN user_accounts u ON s.user_id = u.id
         WHERE s.id = 1 AND s.token_hash = ?;`,
        [tokenHash]
      );

      if (!row) return null;

      return {
        id: row.id,
        name: row.name,
        email: row.email,
        needsCredentials: Boolean(row.needs_credentials),
        authProvider: row.auth_provider === 'google' ? 'google' : 'email',
        avatarUrl: row.avatar_url || '',
        createdAt: row.created_at,
      };
    } catch (err) {
      console.warn('getActiveSessionUser exception:', err);
      return null;
    }
  }

  /**
   * Registers a brand new local account or logs into the matching account using Google OAuth.
   * Preserves the single-user-per-device boundary so student data from different Google accounts never mixes.
   */
  static async registerOrLoginWithGoogle(params: {
    name: string;
    email: string;
    avatarUrl?: string;
  }): Promise<AuthActionResult> {
    try {
      const db = tryGetDb();
      const cleanEmail = params.email.trim().toLowerCase();
      const rawName = (params.name || '').trim();
      const cleanName =
        rawName.length >= 2
          ? rawName.slice(0, 60)
          : (cleanEmail.split('@')[0] || 'Siswa').slice(0, 60);
      const avatarUrl = (params.avatarUrl || '').trim();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
        return { ok: false, error: 'Email akun Google tidak valid.' };
      }

      if (isDisposableEmail(cleanEmail)) {
        return {
          ok: false,
          error: 'Email sementara tidak diizinkan. Gunakan akun Google pribadi atau sekolah.',
        };
      }

      const nowIso = new Date().toISOString();
      const existingAccount = db
        ? db.getFirstSync<any>('SELECT * FROM user_accounts ORDER BY id ASC LIMIT 1;')
        : readWebDb().user_account;

      let userId = 1;
      let createdAt = nowIso;
      let isNewAccount = false;

      if (existingAccount) {
        const existingEmailLower = String(existingAccount.email || '').trim().toLowerCase();
        const isLegacyUnclaimed = Number(existingAccount.needs_credentials) === 1;

        if (existingEmailLower === cleanEmail || isLegacyUnclaimed) {
          userId = existingAccount.id;
          createdAt = existingAccount.created_at || nowIso;

          if (!db) {
            const state = readWebDb();
            state.user_account = {
              id: userId,
              name: cleanName,
              email: cleanEmail,
              password_hash: existingAccount.password_hash || '',
              salt: existingAccount.salt || '',
              needs_credentials: 0,
              auth_provider: 'google',
              avatar_url: avatarUrl,
              created_at: createdAt,
              last_login: nowIso,
            };
            writeWebDb(state);
          } else {
            try {
              db.runSync(
                `UPDATE user_accounts
                 SET name = ?, email = ?, needs_credentials = 0, auth_provider = 'google', avatar_url = ?, last_login = ?
                 WHERE id = ?;`,
                [cleanName, cleanEmail, avatarUrl, nowIso, userId]
              );
            } catch {
              db.runSync(
                `UPDATE user_accounts
                 SET name = ?, email = ?, needs_credentials = 0, last_login = ?
                 WHERE id = ?;`,
                [cleanName, cleanEmail, nowIso, userId]
              );
            }
          }
        } else {
          return {
            ok: false,
            code: 'DIFFERENT_ACCOUNT_EXISTS',
            existingEmail: existingAccount.email,
            error: `Perangkat ini sudah terdaftar dengan akun ${existingAccount.email}. Masuk menggunakan akun tersebut agar data belajar tidak tercampur.`,
          };
        }
      } else {
        isNewAccount = true;
        if (!db) {
          const state = readWebDb();
          state.user_account = {
            id: 1,
            name: cleanName,
            email: cleanEmail,
            password_hash: '',
            salt: '',
            needs_credentials: 0,
            auth_provider: 'google',
            avatar_url: avatarUrl,
            created_at: nowIso,
            last_login: nowIso,
          };
          writeWebDb(state);
          userId = 1;
        } else {
          try {
            db.runSync(
              `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, auth_provider, avatar_url, created_at, last_login)
               VALUES (?, ?, '', '', 0, 'google', ?, ?, ?);`,
              [cleanName, cleanEmail, avatarUrl, nowIso, nowIso]
            );
          } catch {
            db.runSync(
              `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at, last_login)
               VALUES (?, ?, '', '', 0, ?, ?);`,
              [cleanName, cleanEmail, nowIso, nowIso]
            );
          }

          const inserted = db.getFirstSync<any>(
            'SELECT id FROM user_accounts WHERE email = ? COLLATE NOCASE;',
            [cleanEmail]
          );
          userId = inserted ? inserted.id : 1;
        }
      }

      // Establish active session
      this.resetRateLimit();
      const rawToken = generateSessionToken();
      const tokenHash = await hashString(rawToken);
      try {
        await SecureStorageAdapter.setItem('auth_session_token', rawToken);
      } catch (secErr) {
        console.warn('SecureStore error saving session token:', secErr);
      }

      if (!db) {
        const state = readWebDb();
        state.active_session = { user_id: userId, token_hash: tokenHash, logged_in_at: nowIso };
        writeWebDb(state);
      } else {
        db.runSync(
          `INSERT OR REPLACE INTO active_sessions (id, user_id, token_hash, logged_in_at)
           VALUES (1, ?, ?, ?);`,
          [userId, tokenHash, nowIso]
        );
      }

      // Sync user_profile if not already populated (preserve existing level/streak on returning login)
      const existingProfile = this.loadUserProfile();
      if (!existingProfile) {
        this.saveUserProfile(
          {
            name: cleanName,
            hasCompletedOnboarding: !isNewAccount,
          },
          'user'
        );
      } else if (!existingProfile.name || (!isNewAccount && !existingProfile.hasCompletedOnboarding)) {
        this.saveUserProfile(
          {
            ...existingProfile,
            name: existingProfile.name || cleanName,
            hasCompletedOnboarding: existingProfile.hasCompletedOnboarding || !isNewAccount,
          },
          'user'
        );
      }

      return {
        ok: true,
        isNewAccount,
        user: {
          id: userId,
          name: cleanName,
          email: cleanEmail,
          needsCredentials: false,
          authProvider: 'google',
          avatarUrl,
          createdAt,
        },
      };
    } catch (err: any) {
      console.warn('registerOrLoginWithGoogle exception:', err);
      const detail = err?.message ? ` (${err.message})` : '';
      return {
        ok: false,
        error: `Terjadi kendala saat menyimpan sesi Google di perangkat.${detail}`,
      };
    }
  }

  /**
   * Exports all domain tables (including soft-delete tombstones) into a DriveSyncBundle.
   * SECURITY QUARANTINE: Strictly excludes user_accounts, active_sessions, and auth_rate_limit.
   */
  static exportSyncBundle(): DriveSyncBundle {
    const fallbackNow = nowUtcIso();
    const fallbackDev = getDeviceIdSync();
    const db = tryGetDb();

    if (!db) {
      const state = readWebDb();
      return {
        schemaVersion: 1,
        lastModified: fallbackNow,
        subjects: state.subjects || [],
        schedules: state.schedules || [],
        tasks: state.tasks || [],
        subtasks: state.subtasks || [],
        exams: state.exams || [],
        notes: state.notes || [],
        userProfile: state.user_profile || undefined,
      };
    }

    const mapMeta = (r: any) => ({
      version: Number(r.version) || 1,
      deviceId: r.device_id || fallbackDev,
      updatedAt: r.updated_at || r.created_at || fallbackNow,
      deletedAt: r.deleted_at || null,
    });

    const subjects: SyncRecord[] = db.getAllSync<any>('SELECT * FROM subjects;').map((r) => ({
      id: r.id,
      name: r.name,
      room: r.room || '',
      teacher: r.teacher || '',
      color: r.color || '#2563EB',
      bgColor: r.bg_color || '#DBEAFE',
      initial: r.initial || 'M',
      ...mapMeta(r),
    }));

    const schedules: SyncRecord[] = db.getAllSync<any>('SELECT * FROM schedules;').map((r) => ({
      id: r.id,
      subjectId: r.subject_id,
      dayOfWeek: r.day_of_week,
      startTime: r.start_time,
      endTime: r.end_time || '09:00',
      ...mapMeta(r),
    }));

    const tasks: SyncRecord[] = db.getAllSync<any>('SELECT * FROM tasks;').map((r) => ({
      id: r.id,
      subjectId: r.subject_id ?? null,
      title: r.title,
      deadlineDate: r.deadline_date,
      priority: r.priority || 'normal',
      isCompleted: Boolean(r.is_completed),
      createdAt: r.created_at || fallbackNow,
      ...mapMeta(r),
    }));

    const subtasks: SyncRecord[] = db.getAllSync<any>('SELECT * FROM subtasks;').map((r) => ({
      id: r.id,
      taskId: r.task_id,
      title: r.title,
      isCompleted: Boolean(r.is_completed),
      orderIdx: Number(r.order_idx) || 0,
      ...mapMeta(r),
    }));

    const exams: SyncRecord[] = db.getAllSync<any>('SELECT * FROM exams;').map((r) => ({
      id: r.id,
      subjectId: r.subject_id ?? null,
      title: r.title,
      examDate: r.exam_date,
      ...mapMeta(r),
    }));

    const notes: SyncRecord[] = db.getAllSync<any>('SELECT * FROM notes;').map((r) => ({
      id: r.id,
      subjectId: r.subject_id ?? null,
      date: r.date,
      content: r.content,
      createdAt: r.created_at || fallbackNow,
      ...mapMeta(r),
    }));

    const profileRow = db.getFirstSync<any>('SELECT * FROM user_profile WHERE id = 1;');
    const userProfile = profileRow
      ? {
          id: 1,
          name: profileRow.name || '',
          username: profileRow.username || '',
          school: profileRow.school || '',
          grade: profileRow.grade || '',
          currentLevel: profileRow.current_level || 1,
          levelTitle: profileRow.level_title || 'Pelajar Baru',
          currentExp: profileRow.current_exp || 0,
          maxExp: profileRow.max_exp || 100,
          streakDays: profileRow.streak_days || 0,
          lastActiveDate: profileRow.last_active_date || '',
          hasCompletedOnboarding: Boolean(profileRow.has_completed_onboarding),
          ...mapMeta(profileRow),
        }
      : undefined;

    return {
      schemaVersion: 1,
      lastModified: fallbackNow,
      subjects,
      schedules,
      tasks,
      subtasks,
      exams,
      notes,
      userProfile,
    };
  }

  /**
   * Applies a merged DriveSyncBundle into local SQLite transactionally (source = 'sync').
   * Never enqueues to offline_drive_sync_queue and never modifies credential tables.
   */
  static applyMergedSyncBundle(bundle: DriveSyncBundle): boolean {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      if (bundle.userProfile && typeof bundle.userProfile.name === 'string') {
        state.user_profile = bundle.userProfile;
      }
      state.subjects = bundle.subjects || [];
      state.schedules = bundle.schedules || [];
      state.tasks = bundle.tasks || [];
      state.subtasks = bundle.subtasks || [];
      state.exams = bundle.exams || [];
      state.notes = bundle.notes || [];
      writeWebDb(state);
      return true;
    }
    try {
      db.execSync('BEGIN TRANSACTION;');

      if (bundle.userProfile && typeof bundle.userProfile.name === 'string') {
        const p = bundle.userProfile;
        try {
          db.runSync(
            `INSERT OR REPLACE INTO user_profile (
              id, name, username, school, grade, current_level, level_title, current_exp, max_exp,
              streak_days, last_active_date, has_completed_onboarding,
              version, device_id, updated_at, deleted_at
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              p.name,
              p.username || '',
              p.school || '',
              p.grade || '',
              p.currentLevel ?? 1,
              p.levelTitle || 'Pelajar Baru',
              p.currentExp ?? 0,
              p.maxExp ?? 100,
              p.streakDays ?? 0,
              p.lastActiveDate || '',
              p.hasCompletedOnboarding ? 1 : 0,
              p.version || 1,
              p.deviceId || '',
              p.updatedAt || nowUtcIso(),
              p.deletedAt || null,
            ]
          );
        } catch {
          db.runSync(
            `INSERT OR REPLACE INTO user_profile (
              id, name, school, grade, current_level, level_title, current_exp, max_exp,
              streak_days, last_active_date, has_completed_onboarding,
              version, device_id, updated_at, deleted_at
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              p.name,
              p.school || '',
              p.grade || '',
              p.currentLevel ?? 1,
              p.levelTitle || 'Pelajar Baru',
              p.currentExp ?? 0,
              p.maxExp ?? 100,
              p.streakDays ?? 0,
              p.lastActiveDate || '',
              p.hasCompletedOnboarding ? 1 : 0,
              p.version || 1,
              p.deviceId || '',
              p.updatedAt || nowUtcIso(),
              p.deletedAt || null,
            ]
          );
        }
      }

      for (const s of bundle.subjects || []) {
        try {
          db.runSync(
            `INSERT OR REPLACE INTO subjects (
              id, name, room, teacher, color, bg_color, initial, version, device_id, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              s.id,
              s.name || 'Mata Pelajaran',
              s.room || '',
              s.teacher || '',
              s.color || '#2563EB',
              s.bgColor || '#DBEAFE',
              s.initial || 'M',
              s.version || 1,
              s.deviceId || '',
              s.updatedAt || nowUtcIso(),
              s.deletedAt || null,
            ]
          );
        } catch {
          db.runSync(
            `INSERT OR REPLACE INTO subjects (
              id, name, room, color, bg_color, initial, version, device_id, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              s.id,
              s.name || 'Mata Pelajaran',
              s.room || '',
              s.color || '#2563EB',
              s.bgColor || '#DBEAFE',
              s.initial || 'M',
              s.version || 1,
              s.deviceId || '',
              s.updatedAt || nowUtcIso(),
              s.deletedAt || null,
            ]
          );
        }
      }

      for (const sch of bundle.schedules || []) {
        db.runSync(
          `INSERT OR REPLACE INTO schedules (
            id, subject_id, day_of_week, start_time, end_time, version, device_id, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            sch.id,
            sch.subjectId,
            sch.dayOfWeek,
            sch.startTime,
            sch.endTime || '09:00',
            sch.version || 1,
            sch.deviceId || '',
            sch.updatedAt || nowUtcIso(),
            sch.deletedAt || null,
          ]
        );
      }

      for (const t of bundle.tasks || []) {
        db.runSync(
          `INSERT OR REPLACE INTO tasks (
            id, subject_id, title, deadline_date, priority, is_completed, created_at,
            version, device_id, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            t.id,
            t.subjectId ?? null,
            t.title,
            t.deadlineDate,
            t.priority || 'normal',
            t.isCompleted ? 1 : 0,
            t.createdAt || nowUtcIso(),
            t.version || 1,
            t.deviceId || '',
            t.updatedAt || nowUtcIso(),
            t.deletedAt || null,
          ]
        );
      }

      for (const sub of bundle.subtasks || []) {
        db.runSync(
          `INSERT OR REPLACE INTO subtasks (
            id, task_id, title, is_completed, order_idx, version, device_id, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            sub.id,
            sub.taskId,
            sub.title,
            sub.isCompleted ? 1 : 0,
            sub.orderIdx ?? 0,
            sub.version || 1,
            sub.deviceId || '',
            sub.updatedAt || nowUtcIso(),
            sub.deletedAt || null,
          ]
        );
      }

      for (const e of bundle.exams || []) {
        db.runSync(
          `INSERT OR REPLACE INTO exams (
            id, subject_id, title, exam_date, version, device_id, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            e.id,
            e.subjectId ?? null,
            e.title,
            e.examDate,
            e.version || 1,
            e.deviceId || '',
            e.updatedAt || nowUtcIso(),
            e.deletedAt || null,
          ]
        );
      }

      for (const n of bundle.notes || []) {
        db.runSync(
          `INSERT OR REPLACE INTO notes (
            id, subject_id, date, content, created_at, version, device_id, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            n.id,
            n.subjectId ?? null,
            n.date,
            n.content,
            n.createdAt || nowUtcIso(),
            n.version || 1,
            n.deviceId || '',
            n.updatedAt || nowUtcIso(),
            n.deletedAt || null,
          ]
        );
      }

      db.execSync('COMMIT;');
      return true;
    } catch (err) {
      try {
        db.execSync('ROLLBACK;');
      } catch {}
      console.warn('Failed to apply merged sync bundle:', err);
      return false;
    }
  }

  /**
   * Clears the active session from SecureStore and SQLite.
   */
  static async clearActiveSession(): Promise<void> {
    try {
      try {
        await SecureStorageAdapter.removeItem('auth_session_token');
      } catch (secErr) {
        console.warn('SecureStore deleteItemAsync error:', secErr);
      }

      const db = tryGetDb();
      if (!db) {
        const state = readWebDb();
        state.active_session = null;
        writeWebDb(state);
        return;
      }
      db.runSync('DELETE FROM active_sessions;');
    } catch (err) {
      console.warn('clearActiveSession exception:', err);
    }
  }
}
