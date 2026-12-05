import { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { store, useAppDispatch, useAppSelector } from '../../store/store';
import { LocalDataRepository } from '../../db/repository';
import { LocalNotificationService } from '../../shared/notifications/notificationService';
import { GoogleIntegrationService } from '../../features/auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../../features/storage/services/googleDriveSyncOrchestrator';
import { setTasks } from '../../features/tasks/taskSlice';
import { setSubjects, setSchedules, setExams } from '../../features/schedule/scheduleSlice';
import { setNotes } from '../../features/notes/noteSlice';
import { recordDailyActivity, setUserProfile } from '../../features/user/userSlice';
import { setAuthenticatedUser, clearSession } from '../../features/auth/authSlice';
import { setDeviceOnline, setManualOfflineMode } from '../../features/network/networkSlice';
import { hydrateSettings } from '../../features/settings/settingsSlice';
import { SettingsStorage } from '../../features/settings/settingsStorage';
import { NetworkMonitorService } from '../../features/network/services/networkMonitorService';
import { getDateOnlyString } from '../../shared/utils/dateUtils';

/**
 * Orchestrates app startup hydration, connectivity monitoring,
 * settings persistence, Google Drive sync, and local notification scheduling.
 */
export function useAppBootstrap(): { isInitializing: boolean } {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const settings = useAppSelector((state) => state.settings);
  const schedules = useAppSelector((state) => state.schedule.schedules);
  const exams = useAppSelector((state) => state.schedule.exams);

  const [isInitializing, setIsInitializing] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  // Persist user UI settings whenever they change after initial hydration
  useEffect(() => {
    if (!settingsLoaded) return;
    SettingsStorage.save(settings);
  }, [settings, settingsLoaded]);

  // Synchronize real local notifications whenever preferences, schedules, or exams change
  useEffect(() => {
    if (!isAuthenticated || !settingsLoaded) return;
    LocalNotificationService.syncPreferenceReminders(
      settings.notifications,
      schedules,
      exams
    ).catch(() => {});
  }, [isAuthenticated, settingsLoaded, settings.notifications, schedules, exams]);

  // Real-time internet monitor
  useEffect(() => {
    const unsubscribe = NetworkMonitorService.subscribeConnectivity((online) => {
      dispatch(setDeviceOnline(online));
    });
    return unsubscribe;
  }, [dispatch]);

  // Verify active session on startup & load initial local data + saved settings
  useEffect(() => {
    async function bootstrap() {
      try {
        const [savedManualOffline, savedSettings] = await Promise.all([
          NetworkMonitorService.loadManualOfflinePreference(),
          SettingsStorage.load(),
        ]);
        dispatch(setManualOfflineMode(savedManualOffline));
        if (savedSettings) {
          dispatch(hydrateSettings(savedSettings));
        }
        setSettingsLoaded(true);

        const activeUser = await LocalDataRepository.getActiveSessionUser();
        if (activeUser) {
          dispatch(
            setAuthenticatedUser({
              id: activeUser.id,
              name: activeUser.name,
              email: activeUser.email,
              needsCredentials: !!activeUser.needsCredentials,
              authProvider: activeUser.authProvider,
              avatarUrl: activeUser.avatarUrl,
              createdAt: activeUser.createdAt,
            })
          );

          const loadedSchedules = LocalDataRepository.loadSchedules();
          const loadedTasks = LocalDataRepository.loadTasks();
          const loadedExams = LocalDataRepository.loadExams();
          const loadedNotes = LocalDataRepository.loadNotes();

          const savedProfile = LocalDataRepository.loadUserProfile();
          if (savedProfile) {
            const inferredCompleted =
              savedProfile.hasCompletedOnboarding ||
              loadedSchedules.length > 0 ||
              loadedTasks.length > 0 ||
              loadedExams.length > 0;
            const normalizedProfile = {
              ...savedProfile,
              hasCompletedOnboarding: inferredCompleted,
            };

            if (normalizedProfile.username && !savedSettings?.username) {
              dispatch(hydrateSettings({ username: normalizedProfile.username }));
            }

            if (normalizedProfile.lastActiveDate) {
              const today = getDateOnlyString();
              const [y1, m1, d1] = normalizedProfile.lastActiveDate.split('-').map(Number);
              const [y2, m2, d2] = today.split('-').map(Number);
              const prevUTC = Date.UTC(y1, m1 - 1, d1);
              const todayUTC = Date.UTC(y2, m2 - 1, d2);
              const diffDays = Math.round((todayUTC - prevUTC) / (1000 * 60 * 60 * 24));
              if (diffDays > 1 && normalizedProfile.streakDays > 0) {
                const updated = { ...normalizedProfile, streakDays: 0 };
                LocalDataRepository.saveUserProfile(updated);
                dispatch(setUserProfile(updated));
              } else {
                dispatch(setUserProfile(normalizedProfile));
              }
            } else {
              dispatch(setUserProfile(normalizedProfile));
            }

            // Record daily presence streak immediately for active logged-in sessions
            if (normalizedProfile.hasCompletedOnboarding) {
              const prevStreak = store.getState().user.streakDays;
              const prevDate = store.getState().user.lastActiveDate;
              dispatch(recordDailyActivity());
              const nextUser = store.getState().user;
              if (nextUser.streakDays !== prevStreak || nextUser.lastActiveDate !== prevDate) {
                LocalDataRepository.saveUserProfile(nextUser, 'user');
              }
            }
          }

          dispatch(setSubjects(LocalDataRepository.loadSubjects()));
          dispatch(setSchedules(loadedSchedules));
          dispatch(setTasks(loadedTasks));
          dispatch(setExams(loadedExams));
          dispatch(setNotes(loadedNotes));

          if (!savedManualOffline && store.getState().network.isDeviceOnline) {
            GoogleIntegrationService.getConnectionStatus()
              .then(async (conn) => {
                if (!conn.isConnected) return;
                const syncRes = await GoogleDriveSyncOrchestrator.syncNow();
                if (syncRes.ok) {
                  const freshProfile = LocalDataRepository.loadUserProfile();
                  if (freshProfile) {
                    dispatch(
                      setUserProfile({
                        ...freshProfile,
                        hasCompletedOnboarding:
                          freshProfile.hasCompletedOnboarding ||
                          store.getState().user.hasCompletedOnboarding,
                      })
                    );
                  }
                  dispatch(setSubjects(LocalDataRepository.loadSubjects()));
                  dispatch(setSchedules(LocalDataRepository.loadSchedules()));
                  dispatch(setTasks(LocalDataRepository.loadTasks()));
                  dispatch(setExams(LocalDataRepository.loadExams()));
                  dispatch(setNotes(LocalDataRepository.loadNotes()));
                }
              })
              .catch(() => {});
          }
        } else {
          dispatch(clearSession());
        }
      } catch (err) {
        console.warn('Bootstrap error:', err);
      } finally {
        setIsInitializing(false);
        SplashScreen.hideAsync().catch(() => {});
      }
    }

    bootstrap();
  }, [dispatch]);

  return { isInitializing };
}
