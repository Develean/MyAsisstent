import { LocalDataRepository } from '../../../db/repository';
import { GoogleIntegrationService } from '../../auth/services/googleIntegrationService';
import { OfflineSyncQueueService } from '../../network/services/offlineSyncQueue';
import { DriveSyncEngine } from './driveSyncEngine';
import { DriveSyncBundle } from '../types/driveSyncTypes';
import { nowUtcIso } from '../../../shared/utils/dateTimeUtils';

export interface DriveSyncRunResult {
  ok: boolean;
  hadRemoteData?: boolean;
  needsReconciliation?: boolean;
  needsReconnect?: boolean;
  syncedAt?: string;
  error?: string;
  remoteBundle?: DriveSyncBundle;
}

export class GoogleDriveSyncOrchestrator {
  /**
   * Executes a Drive API call with automatic single-retry token refresh on HTTP 401.
   */
  private static async withValidDriveToken<T>(
    operation: (accessToken: string) => Promise<T>
  ): Promise<{ ok: boolean; value?: T; needsReconnect?: boolean; error?: string }> {
    let token = await GoogleIntegrationService.getDriveAccessToken();
    if (!token) {
      return { ok: false, needsReconnect: true, error: 'Akun Google Drive belum terhubung.' };
    }

    try {
      const value = await operation(token);
      return { ok: true, value };
    } catch (err: any) {
      if (err?.message === 'UNAUTHORIZED_401') {
        const refreshed = await GoogleIntegrationService.refreshDriveAccessToken();
        if (!refreshed.ok || !refreshed.accessToken) {
          return {
            ok: false,
            needsReconnect: true,
            error:
              refreshed.error ||
              'Sesi Google Drive kedaluwarsa. Silakan hubungkan kembali akun Google Anda.',
          };
        }

        try {
          const retryValue = await operation(refreshed.accessToken);
          return { ok: true, value: retryValue };
        } catch (retryErr: any) {
          return {
            ok: false,
            error: retryErr?.message || 'Gagal sinkronisasi Google Drive setelah refresh token.',
          };
        }
      }

      return {
        ok: false,
        error: err?.message || 'Gagal menghubungi Google Drive. Periksa koneksi internetmu.',
      };
    }
  }

  /**
   * Performs full bidirectional sync between local SQLite and the authenticated user's
   * personal Google Drive hidden appDataFolder (`myasisten_sync.json`).
   * Strictly enforces credential quarantine and deterministic 3-tuple LWW merge.
   */
  static async syncNow(options?: {
    forceMerge?: boolean;
    preferRemoteOnly?: boolean;
  }): Promise<DriveSyncRunResult> {
    try {
      const conn = await GoogleIntegrationService.getConnectionStatus();
      if (!conn.isConnected) {
        return {
          ok: false,
          needsReconnect: true,
          error: 'Google Drive belum terhubung.',
        };
      }

      // 1. Export local domain records (credentials strictly excluded)
      const localBundle = LocalDataRepository.exportSyncBundle();
      DriveSyncEngine.validateSecurityBoundary(localBundle);

      // 2. Find existing file in user's personal Google Drive appDataFolder
      const findRes = await this.withValidDriveToken((token) =>
        DriveSyncEngine.findAppDataFile(token)
      );
      if (!findRes.ok) {
        return {
          ok: false,
          needsReconnect: findRes.needsReconnect,
          error: findRes.error,
        };
      }

      const existingFileId = findRes.value || undefined;
      let remoteBundle: DriveSyncBundle | null = null;

      if (existingFileId) {
        const dlRes = await this.withValidDriveToken((token) =>
          DriveSyncEngine.downloadAppData(token, existingFileId)
        );
        if (!dlRes.ok) {
          return {
            ok: false,
            needsReconnect: dlRes.needsReconnect,
            error: dlRes.error,
          };
        }
        remoteBundle = dlRes.value || null;
      }

      // 3. Merge or initialize remote storage
      let bundleToUpload: DriveSyncBundle = localBundle;

      if (remoteBundle) {
        if (options?.preferRemoteOnly) {
          bundleToUpload = remoteBundle;
          LocalDataRepository.applyMergedSyncBundle(remoteBundle);
        } else {
          const merged = DriveSyncEngine.mergeBundles(
            localBundle,
            remoteBundle,
            conn.lastSyncAt
          );

          if (merged.needsReconciliation && !options?.forceMerge) {
            return {
              ok: false,
              needsReconciliation: true,
              hadRemoteData: true,
              remoteBundle,
              error:
                'Perangkat ini offline lebih dari 30 hari. Konfirmasi rekonsiliasi data diperlukan.',
            };
          }

          bundleToUpload = merged.mergedBundle;
          const applied = LocalDataRepository.applyMergedSyncBundle(bundleToUpload);
          if (!applied) {
            return {
              ok: false,
              error: 'Gagal menyimpan hasil sinkronisasi ke database lokal.',
            };
          }
        }
      }

      // 4. Upload merged/initial snapshot back to the user's personal Google Drive
      const uploadRes = await this.withValidDriveToken((token) =>
        DriveSyncEngine.uploadAppData(token, bundleToUpload, existingFileId)
      );
      if (!uploadRes.ok || !uploadRes.value) {
        return {
          ok: false,
          needsReconnect: uploadRes.needsReconnect,
          error: uploadRes.error || 'Gagal mengunggah cadangan ke Google Drive.',
        };
      }

      const syncedAt = uploadRes.value.modifiedTime || nowUtcIso();
      await GoogleIntegrationService.setLastSyncTimestamp(syncedAt);
      OfflineSyncQueueService.clearQueue();

      return {
        ok: true,
        hadRemoteData: Boolean(remoteBundle),
        syncedAt,
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Terjadi kesalahan saat menyinkronkan Google Drive.',
      };
    }
  }
}

