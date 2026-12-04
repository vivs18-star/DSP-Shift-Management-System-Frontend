import {
  useEffect,
  useState,
  createContext,
  useContext,
  ReactNode,
  useCallback,
  useRef
} from 'react';

import { useUpsertBulkShift } from '@api/newShift';
import { patientRepository, visitRepository } from '@api/repositories';
import { ClientDTO } from '@api/types/client.dto';
import { extractVisitListRows } from '@api/utils/visitListPayload';
import { SHIFT_STATUS } from '@constant/index';
import {
  dbObjectToFormData,
  extractApiErrorMessage,
  extractBlackoutRejection,
  isPermanentVisitSyncRejection,
  isValidVisitUuid
} from '@helper/index';
import {
  buildSyncRejection,
  findLocalVisitForServerResult,
  isAwaitingSync,
  resolveOutcome,
  withStableClientVisitId,
  type BulkServerVisitResult
} from '@helper/visitSyncOutcome';
import { resolveVisitSyncWatermark } from '@helper/visitSyncWatermark';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import {
  getUnsyncedForms,
  updateFormOffline,
  getAllForms,
  setMeta,
  deleteItem,
  saveFormOffline
} from '@/db';
import { secureDB } from '@/db/secureDataBase';
import { remapShiftCarePlanVisitId } from '@/db/shiftCarePlan';
import { remapShiftEvidenceShiftId } from '@/db/shiftEvidence';
import { remapShiftMedicalProfessionalVisitShiftId } from '@/db/shiftMedicalProfessionalVisit';
import { syncManager } from '@/db/syncManager';
import { syncPendingShiftCarePlanData } from '@/db/syncShiftCarePlan';
import { syncPendingShiftEvidenceData } from '@/db/syncShiftEvidence';
import { syncPendingShiftMedicalProfessionalVisitData } from '@/db/syncShiftMedicalProfessionalVisit';
import { prefetchDspOfflineChunks } from '@/lib/cache/prefetchDspOfflineChunks';
import { getNetworkOnline, onAppResume, onNetworkChange } from '@/platform';
import { NewShiftSchemaType } from '@/types/index';

import {
  getInitialSyncFailsafeRemainingMs,
  isInitialSyncSettledForSession,
  markInitialSyncSettledForSession
} from './initialSyncGate';

/** How long UIs wait on the first sync / reconcile before using local data. */
const SYNC_GATE_FAILSAFE_MS = 15000;

const TERMINAL_SHIFT_STATUSES = new Set<string>([
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.IN_REVIEW,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.REJECTED
]);

/**
 * Drop rejected clock-out poison pills so download can restore server RUNNING.
 * Only quarantines terminal rows that already have a server UUID — never wipes
 * pure offline creations (tempId-only) that still need upload retry.
 */
async function quarantineRejectedTerminalVisits(
  unsynced: NewShiftSchemaType[]
): Promise<void> {
  for (const item of unsynced) {
    const status = String(item.status ?? '');
    const looksTerminal =
      TERMINAL_SHIFT_STATUSES.has(status) || Boolean(item.endedAt);
    if (!looksTerminal) continue;
    if (!isValidVisitUuid(item.id)) continue;
    const localKey = item.tempId || item.id;
    if (localKey == null) continue;
    try {
      await deleteItem(localKey as number | string);
    } catch (e) {
      console.warn('[Sync] Failed to quarantine unsynced visit', localKey, e);
    }
  }
}

/**
 * Blackout permanently rejects clock-in. Local RUNNING rows that never synced
 * must be removed or bulk-upsert retries forever and skips the exception modal.
 */
async function quarantineBlackoutRejectedClockIns(
  unsynced: NewShiftSchemaType[]
): Promise<void> {
  for (const item of unsynced) {
    if (String(item.status ?? '') !== SHIFT_STATUS.RUNNING) continue;
    const localKey = item.tempId || item.id;
    if (localKey == null) continue;
    try {
      await deleteItem(localKey as number | string);
    } catch (e) {
      console.warn(
        '[Sync] Failed to quarantine blackout-rejected clock-in',
        localKey,
        e
      );
    }
  }
}

interface OfflineSyncContextType {
  synced: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  /** True once the mandatory server reconcile (upload + download) has completed at least once this session. */
  reconciled: boolean;
  /**
   * True once the first sync of this session has finished (success or
   * failure), we started offline, or the failsafe timeout elapsed. Screens
   * that wait for the first visit snapshot must stop waiting once this is
   * true, so a slow or hung sync can never leave them loading forever.
   */
  initialSyncSettled: boolean;
  triggerSync: () => void;
  triggerFullSync: () => void;
}

const visitColumnsToFetch = [
  'patient',
  'status',
  'startedAt',
  'endedAt',
  'submittedAt',
  'scheduledStartAt',
  'scheduledEndAt',
  'serviceType',
  'address',
  'filePaths',
  'signature',
  'draft',
  'documentationStatus',
  'hasTimeOverlap',
  'handoffSourceVisitId',
  'handoffAcknowledgedAt',
  // Documentation / geo — omit these and sync overwrite wipes offline IDB fields
  'notes',
  'latitude',
  'longitude',
  'gpsAccuracy',
  'attestation',
  'attestationName',
  'followUp',
  'followUpNote',
  'clientPresent',
  'clientPresentNote',
  'safetyCheck',
  'safetyCheckNote',
  'medicationReviewed',
  'medicationReviewedNote',
  'queuePosition',
  'careSessionId',
  'activatedAt',
  'isManualTimeEntry',
  'isAdminOnly',
  'adminTimeReason',
  'dateOfService'
];

const OfflineSyncContext = createContext<OfflineSyncContextType | undefined>(
  undefined
);

/** Longest a single sync run may keep the shift UI in its loading state. */
export const SYNC_UI_WATCHDOG_MS = 20_000;

const useOfflineFormSyncLogic = () => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [synced, setSynced] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [reconciled, setReconciled] = useState<boolean>(false);
  // Keyed by user so the gate survives remounts of this provider within the
  // tab session but a different account waits for its own first sync.
  const sessionUserId = useSelector(
    (state: { user?: { id?: string } }) => state.user?.id ?? ''
  );
  const [settledForMount, setInitialSyncSettledState] = useState<boolean>(
    () => isInitialSyncSettledForSession(sessionUserId)
  );
  const initialSyncSettled =
    settledForMount || isInitialSyncSettledForSession(sessionUserId);
  const sessionUserIdRef = useRef(sessionUserId);
  sessionUserIdRef.current = sessionUserId;
  const setInitialSyncSettled = useCallback((value: boolean) => {
    if (value) markInitialSyncSettledForSession(sessionUserIdRef.current);
    setInitialSyncSettledState(value);
  }, []);
  const [, setSyncPhase] = useState<'idle' | 'uploading' | 'downloading'>(
    'idle'
  );

  const isSyncingRef = useRef<boolean>(false);
  const hasInitialSyncRun = useRef<boolean>(false);

  const queryClient = useQueryClient();
  const { mutateAsync: upsertBulkShift } = useUpsertBulkShift();

  /**
   * A sync run awaits network requests and IndexedDB, either of which can
   * hang without ever settling. Without a bound, `isSyncing` stays true and
   * the DSP header / Main CTA show "Loading shift" forever. After
   * SYNC_UI_WATCHDOG_MS the UI is unblocked with local data. `isSyncingRef`
   * stays set until the run itself settles, so a slow upload is never
   * duplicated by an overlapping run.
   */
  const startSyncUiWatchdog = useCallback(() => {
    const timer = setTimeout(() => {
      console.warn(
        `[Sync] Run did not finish within ${SYNC_UI_WATCHDOG_MS}ms; unblocking UI`
      );
      setSynced(true);
      setIsSyncing(false);
      setSyncPhase('idle');
    }, SYNC_UI_WATCHDOG_MS);
    return { release: () => clearTimeout(timer) };
  }, []);

  useEffect(() => {
    prefetchDspOfflineChunks();
  }, []);

  useEffect(() => {
    let active = true;
    void getNetworkOnline().then((online) => {
      if (active) setIsOnline(online);
    });
    const unsubscribe = onNetworkChange(setIsOnline);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // PHASE 1: Upload unsynced visits, then always push pending care-plan / evidence.
  const uploadPendingItems = useCallback(async (): Promise<boolean> => {
    // Rows the server already refused stay in IndexedDB but are never re-sent;
    // including them would rebuild the same rejection on every cycle.
    const unsynced: NewShiftSchemaType[] = [];
    for (const row of (await getUnsyncedForms()).filter(isAwaitingSync)) {
      // Every attempt must send the same clientVisitId so the server can
      // recognise a retry (e.g. after a lost response) as the same visit.
      // Legacy rows saved before the id existed get one minted and persisted
      // here, before upload, so it stays stable across later retries.
      const { item, minted } = withStableClientVisitId(row);
      if (minted) {
        const storageKey = item.tempId ?? item.id;
        if (storageKey != null && storageKey !== '') {
          await updateFormOffline({
            id: storageKey,
            clientVisitId: item.clientVisitId
          });
        }
      }
      unsynced.push(item);
    }

    try {
      if (unsynced.length) {
        const finalFD = new FormData();

        for (let index = 0; index < unsynced.length; index++) {
          const item = unsynced[index];
          const fd = await dbObjectToFormData(item);
          for (const [key, value] of fd.entries()) {
            finalFD.append(`${index}[${key}]`, value);
          }
        }
        const result = await upsertBulkShift(finalFD);

        if (result.success && result.data) {
          const serverResults = result.data as BulkServerVisitResult[];
          const usedIndexes = new Set<number>();

          for (const serverItem of serverResults) {
            if (!serverItem) continue;
            const unsyncedItem = findLocalVisitForServerResult(
              unsynced,
              serverItem,
              usedIndexes
            );
            if (!unsyncedItem) {
              console.warn(
                '[Sync] No local visit matched bulk result',
                serverItem
              );
              continue;
            }

            const outcome = resolveOutcome(serverItem);

            // Transient: leave synced: 0 untouched so the next cycle retries.
            if (outcome === 'failed') continue;

            // Permanent: the shift stays on the device with its documentation
            // intact, but stops retrying and carries the server's explanation.
            if (outcome === 'rejected') {
              // Update the row already in IndexedDB. saveFormOffline does an
              // add, which would copy the shift beside the original.
              const storageKey = unsyncedItem.tempId ?? unsyncedItem.id;
              await updateFormOffline({
                id: storageKey,
                syncRejection: buildSyncRejection(serverItem)
              });
              continue;
            }

            if (!serverItem.id) continue;

            const localKey = unsyncedItem.tempId || unsyncedItem.id;

            if (localKey != null && localKey !== '') {
              await deleteItem(localKey as number | string);
            }
            delete unsyncedItem.tempId;
            const serverVisitId = serverItem.id;
            if (localKey && String(localKey) !== serverVisitId) {
              await remapShiftCarePlanVisitId(String(localKey), serverVisitId);
              await remapShiftEvidenceShiftId(String(localKey), serverVisitId);
              await remapShiftMedicalProfessionalVisitShiftId(
                String(localKey),
                serverVisitId
              );
            }
            await saveFormOffline({
              ...unsyncedItem,
              id: serverItem.id,
              synced: 1,
              ...(serverItem.status && { status: serverItem.status }),
              ...(serverItem.queuePosition != null && {
                queuePosition: serverItem.queuePosition
              }),
              // A clean save clears any warning left by an earlier attempt.
              syncWarning: serverItem.warning || null
            });
          }
        } else {
          throw new Error(
            typeof result.message === 'string'
              ? result.message
              : 'Failed to upsert bulk shift'
          );
        }
      }

      const carePlanSynced = await syncPendingShiftCarePlanData();
      const evidenceSynced = await syncPendingShiftEvidenceData();
      const medicalVisitsSynced =
        await syncPendingShiftMedicalProfessionalVisitData();
      if (!carePlanSynced || !evidenceSynced || !medicalVisitsSynced) {
        return false;
      }
    } catch (err) {
      if (isPermanentVisitSyncRejection(err)) {
        console.warn(
          '[Sync] Permanent visit sync rejection — quarantining rejected unsynced visits',
          err
        );
        await quarantineRejectedTerminalVisits(unsynced);
        const isBlackout =
          Boolean(extractBlackoutRejection(err)) ||
          /blackout/i.test(extractApiErrorMessage(err));
        if (isBlackout) {
          await quarantineBlackoutRejectedClockIns(unsynced);
        }
        void queryClient.invalidateQueries({ queryKey: ['local-visits'] });
      }
      return false;
    }
    return true;
  }, [queryClient, upsertBulkShift]);

  // Download ALL visits (for full sync button) — uses tiered sync to
  // preserve unsynced local documentation while applying server lifecycle.
  const downloadAllVisits = useCallback(async () => {
    try {
      const response = await visitRepository.getAll<NewShiftSchemaType>({
        columns: visitColumnsToFetch
      });

      if (response) {
        const data = extractVisitListRows(response.data);

        if (data && data.length > 0) {
          await syncManager({ modifiedVisits: data, deletedVisits: [] }, true);
        }
        await setMeta(
          'lastSyncAt',
          resolveVisitSyncWatermark({ visits: data })
        );
      }

      return true;
    } catch (error) {
      console.error('[FullSync] Failed:', error);
      return false;
    }
  }, []);

  const downloadAllClients = useCallback(async () => {
    const clientColumns = [
      'firstName',
      'lastName',
      'phone',
      'primaryContactName',
      'primaryContactPhone',
      'profileImageFileId',
      'address',
      'notes',
      'carePlanLabels',
      'allowTwoToOneCare',
      'allowThreeToOneCare',
      'createdAt',
      'updatedAt'
    ];
    try {
      const response = await patientRepository.getPatientList<ClientDTO>({
        columns: clientColumns
      });
      if (response) {
        const data: ClientDTO[] = response.data.data.rows || [];
        await secureDB.clearStore('patients');
        if (data && data.length > 0) {
          await Promise.all(
            data.map((item: ClientDTO) =>
              secureDB.put('patients', item, item.id)
            )
          );
        }
      }
      return true;
    } catch (error) {
      console.error('[downloadAllClients] Failed:', error);
      return false;
    }
  }, []);

  // Download server changes (incremental or initial based on lastSyncAt)
  const downloadServerChanges = useCallback(async () => {
    try {
      let lastSync = await secureDB.getMeta<string>('lastSyncAt');

      if (lastSync) {
        const allVisits = await getAllForms();
        if (allVisits.length === 0) {
          await secureDB.setMeta('lastSyncAt', null);
          lastSync = null;
        }
      }

      try {
        const { data } = await visitRepository.getUserVisitStatistics();
        if (data?.success) {
          const statistics = data.data;
          await secureDB.set('statistics', statistics, 'user-dashboard');
        }
      } catch (statsError) {
        console.error(
          '[Sync] Stats fetch failed (continuing with visits):',
          statsError
        );
      }

      if (!lastSync) {
        // INITIAL SYNC: Fetch all visits
        const response = await visitRepository.getAll<NewShiftSchemaType>({
          columns: visitColumnsToFetch
        });
        if (response) {
          const data = extractVisitListRows(response.data);
          if (data && data.length > 0) {
            await syncManager(
              { modifiedVisits: data, deletedVisits: [] },
              true
            );
          }
          await setMeta(
            'lastSyncAt',
            resolveVisitSyncWatermark({ visits: data })
          );
        }
      } else {
        // INCREMENTAL SYNC: Fetch only updated items
        const epoch = Math.floor(new Date(lastSync).getTime() / 1000);

        // Directly fetch using repository to avoid state dependency loop
        const response = await visitRepository.getUpdated(epoch);

        if (response) {
          const { modifiedVisits, deletedVisits, syncedAt } =
            response.data ?? {};

          if (
            (modifiedVisits?.length && modifiedVisits.length > 0) ||
            (deletedVisits?.length && deletedVisits.length > 0)
          ) {
            await syncManager(
              {
                modifiedVisits: modifiedVisits || [],
                deletedVisits: deletedVisits || []
              },
              false
            );
          }
          // Prefer server syncedAt — even on an empty page — so device clock
          // skew cannot mark local data "current" past in-flight edits.
          await setMeta(
            'lastSyncAt',
            resolveVisitSyncWatermark({
              syncedAt,
              visits: [...(modifiedVisits || []), ...(deletedVisits || [])]
            })
          );
        }
      }

      return true;
    } catch (error) {
      console.error('[Sync] Download failed:', error);
      return false;
    }
  }, []);

  // FULL SYNC: Upload pending + Fetch ALL visits (button click)
  const triggerFullSync = useCallback(() => {
    if (!navigator.onLine || isSyncingRef.current) {
      return;
    }

    isSyncingRef.current = true;
    setIsSyncing(true);
    setSynced(false);
    const watchdog = startSyncUiWatchdog();

    const runFullSync = async () => {
      let uploadSuccess = false;
      let downloadSuccess = false;
      try {
        // ========== PHASE 1: UPLOAD FIRST ==========
        setSyncPhase('uploading');

        uploadSuccess = await uploadPendingItems();
        if (!uploadSuccess) {
          console.warn('[FullSync] Upload failed; continuing with download');
        }

        // ========== PHASE 2: FETCH ALL VISITS ==========
        setSyncPhase('downloading');

        const visitsOk = await downloadAllVisits();
        const clientsOk = await downloadAllClients();
        downloadSuccess = visitsOk && clientsOk;

        // ========== SYNC COMPLETE ==========
        queryClient.invalidateQueries({ queryKey: ['local-visits'] });
        queryClient.invalidateQueries({ queryKey: ['patientList'] });
        queryClient.invalidateQueries({ queryKey: ['user-visit-statistics'] });
        queryClient.invalidateQueries({ queryKey: ['org-visit-statistics'] });
        queryClient.invalidateQueries({
          queryKey: ['shift-care-plan-snapshot']
        });
      } catch (error) {
        console.error('[FullSync] Failed:', error);
      } finally {
        watchdog.release();
        // Always unblock UIs waiting on `synced`; only mark reconciled when
        // upload+download both succeeded (failsafe still unblocks after 15s).
        setSynced(true);
        setInitialSyncSettled(true);
        if (uploadSuccess && downloadSuccess) {
          setReconciled(true);
        }
        isSyncingRef.current = false;
        setIsSyncing(false);
        setSyncPhase('idle');
      }
    };

    void runFullSync();
  }, [
    uploadPendingItems,
    downloadAllVisits,
    downloadAllClients,
    queryClient,
    startSyncUiWatchdog
  ]);

  // INCREMENTAL SYNC: Upload pending + Fetch updated visits
  const triggerSync = useCallback(() => {
    // Guard against multiple sync calls
    if (!navigator.onLine || isSyncingRef.current) {
      console.log('[Sync] Skipped - offline or already syncing');
      return;
    }

    isSyncingRef.current = true;
    setIsSyncing(true);
    setSynced(false);
    const watchdog = startSyncUiWatchdog();

    const runSync = async () => {
      let uploadSuccess = false;
      let downloadSuccess = false;
      try {
        // ========== PHASE 1: UPLOAD FIRST ==========
        setSyncPhase('uploading');

        uploadSuccess = await uploadPendingItems();
        if (!uploadSuccess) {
          console.warn('[Sync] Upload failed; continuing with download');
        }

        // ========== PHASE 2: DOWNLOAD AFTER UPLOAD ==========
        setSyncPhase('downloading');

        const clientsOk = await downloadAllClients();
        const visitsOk = await downloadServerChanges();
        downloadSuccess = clientsOk && visitsOk;

        // ========== SYNC COMPLETE ==========
        queryClient.invalidateQueries({ queryKey: ['local-statistics'] });
        queryClient.invalidateQueries({ queryKey: ['local-visits'] });
        queryClient.invalidateQueries({ queryKey: ['patientList'] });
        queryClient.invalidateQueries({ queryKey: ['user-visit-statistics'] });
        queryClient.invalidateQueries({ queryKey: ['org-visit-statistics'] });
        queryClient.invalidateQueries({
          queryKey: ['shift-care-plan-snapshot']
        });
      } catch (error) {
        console.error('[Sync] Failed:', error);
      } finally {
        watchdog.release();
        // Always unblock UIs that wait on `synced` (Main Clock In gate).
        // Do not mark reconciled on failed upload — avoids treating stale
        // local data as server-reconciled while online.
        setSynced(true);
        setInitialSyncSettled(true);
        if (uploadSuccess && downloadSuccess) {
          setReconciled(true);
        }
        isSyncingRef.current = false;
        setIsSyncing(false);
        setSyncPhase('idle');
      }
    };

    void runSync();
  }, [
    uploadPendingItems,
    downloadServerChanges,
    downloadAllClients,
    queryClient,
    startSyncUiWatchdog
  ]);

  // Trigger sync when online (Initial or Reconnection)
  useEffect(() => {
    if (isOnline) {
      if (!hasInitialSyncRun.current) {
        hasInitialSyncRun.current = true;
        const timeout = setTimeout(() => {
          if (!isSyncingRef.current) triggerSync();
        }, 1000);
        return () => clearTimeout(timeout);
      } else {
        const timeout = setTimeout(() => {
          if (!isSyncingRef.current) triggerSync();
        }, 2000);
        return () => clearTimeout(timeout);
      }
    } else if (!hasInitialSyncRun.current) {
      // Offline at startup — skip reconcile gate so local data remains usable
      setReconciled(true);
      setInitialSyncSettled(true);
    }
  }, [isOnline, triggerSync]);

  // Failsafe: if reconcile hasn't completed after 15s, unblock UI with local data
  useEffect(() => {
    if (isOnline && !reconciled) {
      const timeout = setTimeout(
        () => setReconciled(true),
        SYNC_GATE_FAILSAFE_MS
      );
      return () => clearTimeout(timeout);
    }
  }, [isOnline, reconciled]);

  // Failsafe: a sync that never starts (skipped because `navigator.onLine`
  // disagreed with the platform network check, or an unmounted timer) would
  // leave `synced` false and the "Loading shift" gate pending forever.
  useEffect(() => {
    if (isOnline && !synced && !isSyncing) {
      const timeout = setTimeout(() => {
        if (!isSyncingRef.current) setSynced(true);
      }, SYNC_UI_WATCHDOG_MS);
      return () => clearTimeout(timeout);
    }
  }, [isOnline, synced, isSyncing]);

  // Failsafe: a sync request that never settles (no axios timeout) must not
  // keep first-snapshot screens (Current Shift, Clock In) loading forever.
  // The deadline counts from the first mount of the session, so remounting
  // this provider cannot push it back again and again (#988).
  useEffect(() => {
    if (initialSyncSettled) return;
    const timeout = setTimeout(
      () => setInitialSyncSettled(true),
      getInitialSyncFailsafeRemainingMs(sessionUserId, SYNC_GATE_FAILSAFE_MS)
    );
    return () => clearTimeout(timeout);
  }, [initialSyncSettled, sessionUserId, setInitialSyncSettled]);

  useEffect(() => {
    if (isOnline) {
      prefetchDspOfflineChunks();
    }
  }, [isOnline]);

  useEffect(
    () =>
      onAppResume(() => {
        if (!isSyncingRef.current && navigator.onLine) {
          triggerSync();
        }
      }),
    [triggerSync]
  );

  useEffect(() => {
    const handleVisitSyncNeeded = () => {
      if (!isSyncingRef.current && navigator.onLine) {
        triggerSync();
      }
    };
    window.addEventListener(
      'rivergrand:visit-sync-needed',
      handleVisitSyncNeeded
    );
    return () => {
      window.removeEventListener(
        'rivergrand:visit-sync-needed',
        handleVisitSyncNeeded
      );
    };
  }, [triggerSync]);

  return {
    synced,
    isOnline,
    isSyncing,
    reconciled,
    initialSyncSettled,
    triggerSync,
    triggerFullSync
  };
};

export const OfflineSyncProvider = ({ children }: { children: ReactNode }) => {
  const value = useOfflineFormSyncLogic();

  return (
    <OfflineSyncContext.Provider value={value}>
      {children}
    </OfflineSyncContext.Provider>
  );
};

const offlineSyncFallback: OfflineSyncContextType = {
  synced: true,
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
  isSyncing: false,
  reconciled: true,
  initialSyncSettled: true,
  triggerSync: () => undefined,
  triggerFullSync: () => undefined
};

export const useOfflineSync = () => {
  const context = useContext(OfflineSyncContext);
  // Dashboard widgets call this hook; several DSP routes do not wrap
  // OfflineSyncProvider. Throwing here took down the page ErrorBoundary.
  return context ?? offlineSyncFallback;
};
