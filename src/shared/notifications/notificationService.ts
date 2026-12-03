import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { NotificationPrefs } from '../../features/settings/settingsSlice';
import type { ScheduleWithSubject, ExamWithSubject } from '../../features/schedule/scheduleSlice';

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MANAGED_TYPES = new Set([
  'class_reminder',
  'exam_h3',
  'exam_h1',
  'exam_h0',
  'aiko_daily',
]);

// Configure notification behavior for foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export class LocalNotificationService {
  static async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        return false;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('myasisstent-deadline', {
          name: 'Pengingat Jadwal, Ujian & Fokus',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#2474EB',
        });
      }

      return true;
    } catch (err) {
      console.warn('Notification permission error:', err);
      return false;
    }
  }

  /**
   * Synchronizes all scheduled local reminders with the user's 4 NotificationPrefs toggles:
   * - classes: 15 minutes before upcoming classes (next 7 days)
   * - exams: H-3, H-1, and Hari-H countdown alerts
   * - aiko: gentle daily review nudge at 19:00
   * (focus end alerts are checked directly when starting a Focus session)
   */
  static async syncPreferenceReminders(
    prefs: NotificationPrefs,
    schedules: ScheduleWithSubject[],
    exams: ExamWithSubject[]
  ): Promise<{ scheduled: number }> {
    if (Platform.OS === 'web') return { scheduled: 0 };

    try {
      // 1. Cancel previously scheduled managed reminders without touching active focus timers
      const existing = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of existing) {
        const kind = String((req.content?.data as any)?.type || '');
        if (MANAGED_TYPES.has(kind)) {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        }
      }

      const anyEnabled = prefs.classes || prefs.exams || prefs.aiko;
      if (!anyEnabled) return { scheduled: 0 };

      const granted = await this.requestPermissions();
      if (!granted) return { scheduled: 0 };

      let scheduled = 0;
      const now = Date.now();

      // 2. Class Reminders (15 minutes before each class over the next 7 days, capped at 24 alerts)
      if (prefs.classes && schedules.length > 0) {
        const base = new Date();
        for (let offset = 0; offset < 7 && scheduled < 24; offset++) {
          const dayDate = new Date(
            base.getFullYear(),
            base.getMonth(),
            base.getDate() + offset
          );
          const dayName = INDONESIAN_DAYS[dayDate.getDay()];
          const dateISO = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;

          for (const sch of schedules) {
            if (scheduled >= 24) break;
            const matches = sch.specificDate
              ? sch.specificDate === dateISO
              : sch.dayOfWeek === dayName;
            if (!matches || !sch.startTime) continue;

            const [hh, mm] = sch.startTime.split(':').map((x) => parseInt(x, 10) || 0);
            const classStart = new Date(
              dayDate.getFullYear(),
              dayDate.getMonth(),
              dayDate.getDate(),
              hh,
              mm,
              0
            );
            const triggerAt = new Date(classStart.getTime() - 15 * 60 * 1000);
            if (triggerAt.getTime() <= now + 30 * 1000) continue;

            await Notifications.scheduleNotificationAsync({
              content: {
                title: `Kelas ${sch.subject?.name || 'Pelajaran'} 15 menit lagi`,
                body: sch.subject?.room
                  ? `Mulai ${sch.startTime} di ${sch.subject.room}. Siapkan materi belajarmu!`
                  : `Mulai pukul ${sch.startTime}. Yuk bersiap bareng Aiko!`,
                data: { scheduleId: sch.id, type: 'class_reminder' },
                sound: true,
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: triggerAt,
              },
            });
            scheduled++;
          }
        }
      }

      // 3. Exam Countdown Reminders (H-3 07:00, H-1 07:00, Hari-H 06:30)
      if (prefs.exams && exams.length > 0) {
        for (const exam of exams) {
          if (!exam.examDate) continue;
          const [y, m, d] = exam.examDate.split('-').map(Number);
          if (!y || !m || !d) continue;

          const checkpoints: Array<{
            type: string;
            date: Date;
            title: string;
            body: string;
          }> = [
            {
              type: 'exam_h3',
              date: new Date(y, m - 1, d - 3, 7, 0, 0),
              title: `H-3 Ujian ${exam.title}`,
              body: `3 hari lagi menuju ${exam.title}. Yuk cicil riview materi 25 menit hari ini!`,
            },
            {
              type: 'exam_h1',
              date: new Date(y, m - 1, d - 1, 7, 0, 0),
              title: `Besok Ujian ${exam.title}`,
              body: `Persiapan akhir untuk ${exam.title}. Riview ringkasanmu dan istirahat cukup malam ini.`,
            },
            {
              type: 'exam_h0',
              date: new Date(y, m - 1, d, 6, 30, 0),
              title: `Hari H Ujian ${exam.title}`,
              body: `Semangat menghadapi ${exam.title} hari ini! Aiko doakan lancar.`,
            },
          ];

          for (const cp of checkpoints) {
            if (cp.date.getTime() <= now + 30 * 1000) continue;
            await Notifications.scheduleNotificationAsync({
              content: {
                title: cp.title,
                body: cp.body,
                data: { examId: exam.id, type: cp.type },
                sound: true,
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: cp.date,
              },
            });
            scheduled++;
          }
        }
      }

      // 4. Daily Proactive Aiko Review Greeting (19:00 daily)
      if (prefs.aiko) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Aiko: Waktunya riview singkat',
            body: 'Luangkan 15–25 menit untuk menjaga streak dan menuntaskan tugas aktifmu hari ini.',
            data: { type: 'aiko_daily' },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: 19,
            minute: 0,
          },
        });
        scheduled++;
      }

      return { scheduled };
    } catch (err) {
      console.warn('Failed to sync notification preferences:', err);
      return { scheduled: 0 };
    }
  }

  /**
   * Schedule H-1 Day deadline reminder for a task
   */
  static async scheduleTaskDeadlineReminder(
    taskId: number,
    taskTitle: string,
    deadlineDateStr: string
  ): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      const deadline = new Date(deadlineDateStr);
      if (isNaN(deadline.getTime())) return null;

      const triggerDateH1 = new Date(deadline.getTime() - 24 * 60 * 60 * 1000);
      if (triggerDateH1.getTime() > Date.now()) {
        return await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Aiko: Tenggat Besok',
            body: `Tugas "${taskTitle}" jatuh tempo besok. Yuk cicil 1 sesi fokus sekarang!`,
            data: { taskId, type: 'task_h1' },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDateH1,
          },
        });
      }
      return null;
    } catch (err) {
      console.warn('Failed to schedule deadline notification:', err);
      return null;
    }
  }

  /**
   * Schedule Exam countdown reminder
   */
  static async scheduleExamReminder(
    examId: number,
    examTitle: string,
    examDateStr: string,
    daysLeft: number
  ): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      const [year, month, day] = examDateStr.split('-').map(Number);
      const triggerDate = new Date(year, month - 1, day - 1, 7, 0, 0);
      const examMorning = new Date(year, month - 1, day, 6, 30, 0);
      const now = Date.now();

      let scheduledTrigger: Date | null = null;
      if (triggerDate.getTime() > now) {
        scheduledTrigger = triggerDate;
      } else if (examMorning.getTime() > now) {
        const tonight = new Date();
        tonight.setHours(19, 0, 0, 0);
        if (tonight.getTime() > now && tonight.getTime() < examMorning.getTime()) {
          scheduledTrigger = tonight;
        } else {
          scheduledTrigger = new Date(now + 15 * 60 * 1000);
        }
      }

      if (scheduledTrigger) {
        return await Notifications.scheduleNotificationAsync({
          content: {
            title: `Aiko: Ujian ${examTitle} Semakin Dekat`,
            body: `Ujian "${examTitle}" tinggal ${Math.max(1, daysLeft)} hari lagi. Yuk buka catatan & riview!`,
            data: { examId, type: 'exam_countdown' },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: scheduledTrigger,
          },
        });
      }
      return null;
    } catch (err) {
      console.warn('Failed to schedule exam notification:', err);
      return null;
    }
  }

  /**
   * Schedule notification when Focus timer finishes
   */
  static async scheduleFocusEndReminder(
    durationSeconds: number,
    taskTitle?: string
  ): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      return await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Sesi Fokus Selesai!',
          body: taskTitle
            ? `Target fokus untuk "${taskTitle}" tuntas. Ambil jeda istirahat sejenak!`
            : 'Sesi belajarmu tuntas! EXP & streak sudah ditambahkan.',
          data: { type: 'focus_completed' },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: Math.max(1, durationSeconds),
        },
      });
    } catch (err) {
      console.warn('Failed to schedule focus end notification:', err);
      return null;
    }
  }

  static async cancelNotification(notificationId: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch (err) {
      console.warn('Failed to cancel notification:', err);
    }
  }

  static async cancelAllNotifications(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch (err) {
      console.warn('Failed to cancel all notifications:', err);
    }
  }
}
