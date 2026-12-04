import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useBulkUpsertShiftCarePlanSnapshot,
  usePriorCarePlanItems,
  useUpdateShiftCarePlanItem,
  useVisitCarePlanSnapshot
} from '@api/shiftCarePlan';
import { useGetSystemConfigLookup } from '@api/systemConfig';
import {
  buildCategorySettingsMap,
  isOneSummaryCategory,
  normalizeCareCategoryKey,
  oneSummaryCategoryKeys
} from '@constant/carePlanCategorySettings';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import { excludeNonAssignableCarePlanItems } from '@features/admin/Clients/utils/carePlanAssignable';
import { mergeCarePlanItems } from '@features/Caregiver/NewShift/mergeCarePlanItems';
import {
  buildShiftSnapshotAsync,
  type CarePlanLabelForSnapshot
} from '@features/Caregiver/NewShift/snapshotBuilder';
import { filterVisibleCarePlanItems } from '@features/Caregiver/NewShift/utils/carePlanLinkage';
import {
  areShiftCarePlanItemsIncomplete,
  type ShiftCarePlanSectionSummaryState
} from '@features/Caregiver/NewShift/utils/shiftCarePlanValidation';

import {
  cachePriorItemsForClient,
  getCachedPriorItems,
  getItemsByVisitId,
  getSnapshotByVisitId,
  saveShiftCarePlanItemsLocal,
  saveSnapshotLocal,
  markShiftCarePlanItemSynced,
  updateShiftCarePlanItemLocal,
  deleteShiftCarePlanItemsLocal,
  type LocalShiftCarePlanItem,
  type LocalShiftCarePlanSnapshot
} from '@/db/shiftCarePlan';
import { buildSnapshotBulkPayload } from '@/db/shiftCarePlanBulkPayload';
import { isValidVisitUuid } from '@/helper';

import type {
  CarePlanAiFlags,
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus,
  ShiftCarePlanSnapshotDTO
} from '@api/types/shiftCarePlan.dto';

const EMPTY_SECTION_STATE: ShiftCarePlanSectionSummaryState = {
  oneSummaryCategories: [],
  sectionSummaries: null
};

/**
 * Resolve the one-summary categories and section summaries for a visit.
 * The server snapshot is the source of truth for oneSummaryCategories (copied
 * from settings at snapshot creation); unsynced local summaries win over the
 * server copy so offline edits are not lost. Legacy snapshots without the
 * field keep the per-item layout.
 */
export function resolveSectionSummaryState(
  localSnapshot: Pick<
    LocalShiftCarePlanSnapshot,
    'oneSummaryCategories' | 'sectionSummaries' | 'synced'
  > | null,
  serverSnapshot: Pick<
    ShiftCarePlanSnapshotDTO,
    'oneSummaryCategories' | 'sectionSummaries'
  > | null
): ShiftCarePlanSectionSummaryState {
  const categories =
    serverSnapshot && serverSnapshot.oneSummaryCategories !== undefined
      ? serverSnapshot.oneSummaryCategories
      : localSnapshot?.oneSummaryCategories;
  // Local wins when it has unsynced edits or any stored summaries (the
  // react-query server copy can be stale after a local save); otherwise use
  // the server's copy.
  const localSummaries = localSnapshot?.sectionSummaries;
  const sectionSummaries =
    localSnapshot && (localSnapshot.synced === 0 || localSummaries)
      ? (localSummaries ?? serverSnapshot?.sectionSummaries ?? null)
      : (serverSnapshot?.sectionSummaries ?? null);
  return {
    oneSummaryCategories: Array.isArray(categories)
      ? categories.map((key) => normalizeCareCategoryKey(key))
      : [],
    sectionSummaries
  };
}

export function useShiftCarePlan(params: {
  visitId: string | undefined;
  clientId: string | undefined;
  carePlanLabels: CarePlanLabelForSnapshot[];
  sourceCarePlanVersion: string | null;
  userId: string | undefined;
  /** True once shift has started (RUNNING or ENDED), not FRESH. */
  shiftStarted: boolean;
}) {
  const [items, setItems] = useState<ShiftCarePlanItemDTO[]>([]);
  const [isCarePlanSnapshotReady, setIsCarePlanSnapshotReady] = useState(false);
  const [resolvedCarePlanItemCount, setResolvedCarePlanItemCount] = useState<
    number | null
  >(null);
  const itemsRef = useRef<ShiftCarePlanItemDTO[]>(items);
  const canSyncToServer = Boolean(
    params.visitId && isValidVisitUuid(params.visitId)
  );
  const { data: serverSnapshot } = useVisitCarePlanSnapshot(
    params.visitId,
    canSyncToServer && navigator.onLine
  );
  const { data: priorFromApi } = usePriorCarePlanItems(
    params.clientId,
    Boolean(params.clientId) && navigator.onLine
  );
  const { mutateAsync: bulkUpsert } = useBulkUpsertShiftCarePlanSnapshot();
  const { mutateAsync: patchItem } = useUpdateShiftCarePlanItem();
  const { data: carePlanCategoryLookup } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );
  const { data: carePlanOptionLookup } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_OPTION
  );
  const createSnapshotInFlightRef = useRef<Set<string>>(new Set());
  /** Always-current prior query data — avoids stale closures during in-flight builds. */
  const priorFromApiRef = useRef(priorFromApi);
  priorFromApiRef.current = priorFromApi;
  const carePlanOptionLookupRef = useRef(carePlanOptionLookup);
  carePlanOptionLookupRef.current = carePlanOptionLookup;
  const [sectionSummaryState, setSectionSummaryState] =
    useState<ShiftCarePlanSectionSummaryState>(EMPTY_SECTION_STATE);
  const sectionSummaryStateRef =
    useRef<ShiftCarePlanSectionSummaryState>(EMPTY_SECTION_STATE);
  const applySectionSummaryState = useCallback(
    (next: ShiftCarePlanSectionSummaryState) => {
      sectionSummaryStateRef.current = next;
      setSectionSummaryState(next);
    },
    []
  );
  const carePlanCategorySettingsByKey = useMemo(
    () => buildCategorySettingsMap(carePlanCategoryLookup),
    [carePlanCategoryLookup]
  );
  const carePlanCategorySettingsRef = useRef(carePlanCategorySettingsByKey);
  carePlanCategorySettingsRef.current = carePlanCategorySettingsByKey;

  // Keep ref in sync so handleItemChange can read commentRequired without stale closure
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    setIsCarePlanSnapshotReady(false);
    setResolvedCarePlanItemCount(null);
    applySectionSummaryState(EMPTY_SECTION_STATE);
  }, [params.visitId, applySectionSummaryState]);

  useEffect(() => {
    if (!params.shiftStarted) {
      setIsCarePlanSnapshotReady(false);
    }
  }, [params.shiftStarted]);

  useEffect(() => {
    if (
      params.shiftStarted &&
      !params.carePlanLabels.some((l) => l.actionable)
    ) {
      setResolvedCarePlanItemCount(0);
      setIsCarePlanSnapshotReady(true);
    }
  }, [params.shiftStarted, params.carePlanLabels]);

  const markCarePlanSnapshotReady = useCallback(
    async (vid: string) => {
      if (!params.shiftStarted) return;

      const hasActionable = params.carePlanLabels.some((l) => l.actionable);
      if (!hasActionable) {
        setIsCarePlanSnapshotReady(true);
        return;
      }

      const snapshot = await getSnapshotByVisitId(vid);
      if (snapshot) {
        const localItems = await getItemsByVisitId(vid);
        setResolvedCarePlanItemCount(localItems.length);
        setIsCarePlanSnapshotReady(true);
      }
    },
    [params.shiftStarted, params.carePlanLabels]
  );

  useEffect(() => {
    if (priorFromApi?.length && params.clientId) {
      void cachePriorItemsForClient(params.clientId, priorFromApi);
    }
  }, [priorFromApi, params.clientId]);

  const loadLocal = useCallback(
    async (vid: string) => {
      const localItems = await getItemsByVisitId(vid);
      const serverItems =
        serverSnapshot?.snapshot?.visitId === vid
          ? (serverSnapshot.items ?? [])
          : [];

      const localSnapshot = await getSnapshotByVisitId(vid);
      const serverSnapshotRow =
        serverSnapshot?.snapshot?.visitId === vid
          ? serverSnapshot.snapshot
          : null;
      applySectionSummaryState(
        resolveSectionSummaryState(localSnapshot, serverSnapshotRow)
      );
      // Keep the server's one-summary categories locally so the layout
      // survives going offline (additive fields on the IndexedDB row).
      if (
        localSnapshot &&
        serverSnapshotRow &&
        localSnapshot.id === serverSnapshotRow.id &&
        serverSnapshotRow.oneSummaryCategories !== undefined &&
        JSON.stringify(localSnapshot.oneSummaryCategories ?? null) !==
          JSON.stringify(serverSnapshotRow.oneSummaryCategories ?? null)
      ) {
        await saveSnapshotLocal({
          ...localSnapshot,
          oneSummaryCategories: serverSnapshotRow.oneSummaryCategories ?? null,
          ...(localSnapshot.synced === 1
            ? { sectionSummaries: serverSnapshotRow.sectionSummaries ?? null }
            : {})
        });
      }

      const merged = mergeCarePlanItems(localItems, serverItems);
      if (!merged.length) return;

      const orphanIds = localItems
        .filter((l) => !merged.some((m) => m.id === l.id))
        .map((l) => l.id);
      if (orphanIds.length > 0) {
        await deleteShiftCarePlanItemsLocal(orphanIds);
      }

      setItems(merged);

      if (localItems.length === 0 && serverItems.length > 0) {
        await saveShiftCarePlanItemsLocal(
          merged.map((item) => ({
            ...(item as LocalShiftCarePlanItem),
            synced: 1 as const
          }))
        );
      } else if (orphanIds.length > 0) {
        // Keep preferred rows locally after pruning duplicates.
        await saveShiftCarePlanItemsLocal(
          merged.map((item) => ({
            ...(item as LocalShiftCarePlanItem),
            synced: 0 as const
          }))
        );
      }
    },
    [serverSnapshot, applySectionSummaryState]
  );

  useEffect(() => {
    if (!params.visitId) return;
    void loadLocal(params.visitId);
  }, [params.visitId, loadLocal, serverSnapshot]);

  const hasConfiguredActionableLabels = params.carePlanLabels.some(
    (l) => l.actionable
  );

  const createSnapshotAtClockIn = useCallback(
    async (resolvedVisitId: string) => {
      if (!params.clientId || !params.userId) {
        return;
      }

      if (createSnapshotInFlightRef.current.has(resolvedVisitId)) {
        return;
      }
      createSnapshotInFlightRef.current.add(resolvedVisitId);

      try {
        const existing = await getSnapshotByVisitId(resolvedVisitId);
        const existingItems = await getItemsByVisitId(resolvedVisitId);
        if (existing && existingItems.length > 0) {
          await loadLocal(resolvedVisitId);
          await markCarePlanSnapshotReady(resolvedVisitId);
          return;
        }

        // Care supports labels not loaded yet: persisting a snapshot now would save an
        // empty one, and recovery would treat it as "already built". Bail so the
        // effect rebuilds when labels are available.
        if (!params.carePlanLabels.some((l) => l.actionable)) {
          return;
        }

        // Online: wait for prior-items query before building. Falling back to a
        // stale IndexedDB prior cache can mark every label "not due", persist an
        // empty snapshot, and block the checklist until IDB is cleared.
        // Use ref so a call that started before prior loaded still sees fresh data
        // after awaits (recovery also gates on prior — see below).
        const priorApi = priorFromApiRef.current;
        if (navigator.onLine && priorApi === undefined) {
          return;
        }

        const priorCached = params.clientId
          ? await getCachedPriorItems(params.clientId)
          : [];
        const priorSource = priorFromApiRef.current ?? priorCached;
        const priorItems = priorSource.map((p) => ({
          sourceLabelKey: p.sourceLabelKey,
          status: p.status,
          completedAt: p.completedAt ?? null,
          comment: p.comment ?? null
        }));

        const assignableLabels = excludeNonAssignableCarePlanItems(
          params.carePlanLabels,
          carePlanOptionLookupRef.current ?? []
        );

        // Merge isRequired from System Config (CARE_PLAN_OPTION) into labels
        const optionLookup = carePlanOptionLookupRef.current ?? [];
        const optionById = new Map(optionLookup.map((opt) => [opt.id, opt]));
        // Also create a map by normalized label for fallback matching
        const optionByLabel = new Map(
          optionLookup.map((opt) => [opt.label.trim().toLowerCase(), opt])
        );
        const labelsWithRequired = assignableLabels.map((label) => {
          // Try to find matching option by ID first, then by label
          const option = 
            optionById.get(label.id) || 
            optionByLabel.get(label.label.trim().toLowerCase());
          return {
            ...label,
            isRequired: option?.metadata?.isRequired === true || label.isRequired
          };
        });

        const { snapshot, items: drafts } = await buildShiftSnapshotAsync({
          visitId: resolvedVisitId,
          clientId: params.clientId,
          carePlanLabels: labelsWithRequired,
          priorItems,
          sourceCarePlanVersion: params.sourceCarePlanVersion,
          ...(existing?.id ? { snapshotId: existing.id } : {})
        });

        const localItems: LocalShiftCarePlanItem[] = drafts.map((d) => ({
          ...d,
          status: d.status as ShiftCarePlanItemStatus,
          commentRequired: d.commentRequired,
          isRequired: d.isRequired ?? false,
          synced: 0 as const,
          completedAt: d.completedAt ?? null,
          completedByUserId: null,
          comment: d.comment ?? null
        }));

        // Mirror the API: copy the org's "One Summary for Entire Section"
        // categories into the snapshot so offline shifts render the same
        // layout. The server's copy replaces this once synced.
        const localOneSummary = oneSummaryCategoryKeys(
          carePlanCategorySettingsRef.current
        );
        const localSnapshot: LocalShiftCarePlanSnapshot = {
          ...snapshot,
          oneSummaryCategories: localOneSummary.length ? localOneSummary : null,
          sectionSummaries: existing?.sectionSummaries ?? null,
          synced: 0
        };
        await saveSnapshotLocal(localSnapshot);
        applySectionSummaryState(resolveSectionSummaryState(localSnapshot, null));
        if (localItems.length > 0) {
          await saveShiftCarePlanItemsLocal(localItems);
          setItems(localItems);
        } else {
          setItems([]);
        }

        if (navigator.onLine && isValidVisitUuid(resolvedVisitId)) {
          try {
            const result = await bulkUpsert({
              id: snapshot.id,
              visitId: snapshot.visitId,
              clientId: snapshot.clientId,
              sourceCarePlanLabelsHash: snapshot.sourceCarePlanLabelsHash,
              ...(snapshot.sourceCarePlanVersion
                ? { sourceCarePlanVersion: snapshot.sourceCarePlanVersion }
                : {}),
              items: localItems.map((item) => ({
                id: item.id,
                snapshotId: item.snapshotId,
                visitId: item.visitId,
                clientId: item.clientId,
                sourceLabelKey: item.sourceLabelKey,
                label: item.label,
                frequencyKind: item.frequencyKind,
                ...(item.intervalHours != null
                  ? { intervalHours: item.intervalHours }
                  : {}),
                ...(item.timesPerDay != null
                  ? { timesPerDay: item.timesPerDay }
                  : {}),
                ...(item.frequencyKind === 'EVERY_X_DAYS' &&
                item.intervalDays != null
                  ? { intervalDays: item.intervalDays }
                  : {}),
                ...(item.frequencyKind === 'WEEKLY' && item.dayOfWeek != null
                  ? { dayOfWeek: item.dayOfWeek }
                  : {}),
                commentRequired: item.commentRequired,
                timeRequired: item.timeRequired ?? false,
                isRequired: item.isRequired ?? false,
                ...(item.commentHelpText?.trim()
                  ? { commentHelpText: item.commentHelpText.trim() }
                  : {}),
                ...(item.timeHelpText?.trim()
                  ? { timeHelpText: item.timeHelpText.trim() }
                  : {}),
                category: item.category ?? 'CHECKLIST',
                categoryColor: item.categoryColor ?? null,
                status: item.status,
                ...(item.completedAt ? { completedAt: item.completedAt } : {}),
                ...(item.comment ? { comment: item.comment } : {}),
                clientUpdatedAt: item.clientUpdatedAt
              }))
            });
            const serverRow = result?.snapshot;
            if (serverRow && serverRow.oneSummaryCategories !== undefined) {
              const adopted: LocalShiftCarePlanSnapshot = {
                ...localSnapshot,
                oneSummaryCategories: serverRow.oneSummaryCategories ?? null,
                sectionSummaries:
                  serverRow.sectionSummaries ??
                  localSnapshot.sectionSummaries ??
                  null
              };
              await saveSnapshotLocal(adopted);
              applySectionSummaryState(
                resolveSectionSummaryState(adopted, serverRow)
              );
            }
          } catch {
            /* offline — sync queue handles later */
          }
        }

        await markCarePlanSnapshotReady(resolvedVisitId);
      } finally {
        createSnapshotInFlightRef.current.delete(resolvedVisitId);
      }
    },
    [
      params.clientId,
      params.userId,
      params.carePlanLabels,
      params.sourceCarePlanVersion,
      priorFromApi,
      bulkUpsert,
      loadLocal,
      markCarePlanSnapshotReady,
      applySectionSummaryState
    ]
  );

  /** Ensure started shifts get a snapshot (clock-in, reload, or empty-snapshot recovery). */
  useEffect(() => {
    if (
      !params.visitId ||
      !params.shiftStarted ||
      !params.clientId ||
      !params.userId ||
      !hasConfiguredActionableLabels
    ) {
      return;
    }
    // Do not start a build while prior is still loading — that held the in-flight
    // lock, bailed on waitPrior, and skipped later recovery once prior arrived.
    if (navigator.onLine && priorFromApi === undefined) {
      return;
    }
    void (async () => {
      const existing = await getSnapshotByVisitId(params.visitId!);
      const existingItems = existing
        ? await getItemsByVisitId(params.visitId!)
        : [];
      const serverItemCount = serverSnapshot?.items?.length ?? 0;

      // Rebuild while no snapshot row exists at all. createSnapshotAtClockIn
      // bails without persisting when labels or prior items are still loading,
      // so this must not be gated on isCarePlanSnapshotReady — that flag is set
      // early when labels have not arrived yet and would latch the checklist
      // empty for the rest of the shift. A persisted 0-item snapshot is
      // intentional and stops further rebuilds.
      const needsBuild =
        !existing &&
        existingItems.length === 0 &&
        serverItemCount === 0 &&
        hasConfiguredActionableLabels;

      if (existingItems.length === 0 && serverItemCount > 0) {
        await loadLocal(params.visitId!);
        await markCarePlanSnapshotReady(params.visitId!);
        return;
      }

      if (needsBuild) {
        await createSnapshotAtClockIn(params.visitId!);
        return;
      }

      if (existing && existingItems.length > 0) {
        await loadLocal(params.visitId!);
        await markCarePlanSnapshotReady(params.visitId!);
      }
    })();
  }, [
    params.visitId,
    params.shiftStarted,
    params.clientId,
    params.userId,
    hasConfiguredActionableLabels,
    createSnapshotAtClockIn,
    markCarePlanSnapshotReady,
    serverSnapshot?.items?.length,
    priorFromApi,
    loadLocal,
    isCarePlanSnapshotReady
  ]);

  useEffect(() => {
    if (
      !params.visitId ||
      !params.shiftStarted ||
      serverSnapshot?.snapshot?.visitId !== params.visitId
    ) {
      return;
    }
    void markCarePlanSnapshotReady(params.visitId);
  }, [
    params.visitId,
    params.shiftStarted,
    serverSnapshot?.snapshot?.visitId,
    markCarePlanSnapshotReady
  ]);

  const handleItemChange = useCallback(
    async (
      itemId: string,
      patch: {
        status: ShiftCarePlanItemStatus;
        comment?: string;
        completedAt?: string | null;
        aiFlags?: CarePlanAiFlags | null;
      }
    ) => {
      if (!params.userId) return;

      const srcItem = itemsRef.current.find((r) => r.id === itemId);
      if (!srcItem) return;

      const now = new Date().toISOString();
      const status = patch.status;
      const comment =
        patch.comment !== undefined
          ? patch.comment || null
          : (srcItem.comment ?? null);
      const completed =
        status !== 'PENDING'
          ? {
              completedAt:
                patch.completedAt !== undefined && patch.completedAt !== null
                  ? patch.completedAt
                  : (srcItem.completedAt ?? now),
              completedByUserId: params.userId!
            }
          : {
              completedAt: null,
              completedByUserId: null
            };

      const updated: ShiftCarePlanItemDTO = {
        ...srcItem,
        status,
        comment,
        aiFlags:
          patch.aiFlags !== undefined
            ? patch.aiFlags
            : (srcItem.aiFlags ?? null),
        clientUpdatedAt: now,
        ...completed
      };

      setItems((prev) =>
        prev.map((row) => (row.id === itemId ? updated : row))
      );
      itemsRef.current = itemsRef.current.map((row) =>
        row.id === itemId ? updated : row
      );

      await updateShiftCarePlanItemLocal({
        ...(updated as LocalShiftCarePlanItem),
        synced: 0
      });

      const trimmedComment = (comment ?? '').trim();
      // One-summary categories are checkbox-only: the note lives in the
      // section summary, so a blank item comment never blocks the save.
      // Skipped items need no comment (unchecked items are skipped at
      // clock-out); only Completed honours the item's comment requirement.
      const oneSummaryItem = isOneSummaryCategory(
        sectionSummaryStateRef.current.oneSummaryCategories,
        srcItem.category
      );
      const requiresComment =
        !oneSummaryItem && status === 'COMPLETED' && srcItem.commentRequired;
      const isAiFlagsOnlyUpdate =
        patch.aiFlags !== undefined &&
        status === srcItem.status &&
        trimmedComment === (srcItem.comment ?? '').trim();

      if (requiresComment && !trimmedComment && !isAiFlagsOnlyUpdate) {
        return;
      }

      if (navigator.onLine) {
        try {
          await patchItem({
            itemId,
            payload: {
              status,
              comment: comment ?? undefined,
              ...(patch.aiFlags !== undefined
                ? { aiFlags: patch.aiFlags }
                : {}),
              ...(status !== 'PENDING'
                ? {
                    completedAt:
                      patch.completedAt !== undefined &&
                      patch.completedAt !== null
                        ? patch.completedAt
                        : (srcItem.completedAt ?? now)
                  }
                : {}),
              clientUpdatedAt: now
            }
          });
          await markShiftCarePlanItemSynced(itemId);
          await updateShiftCarePlanItemLocal({
            ...(updated as LocalShiftCarePlanItem),
            synced: 1
          });
        } catch {
          /* queued on reconnect */
        }
      }
    },
    [params.userId, patchItem]
  );

  /**
   * Save the "How did you support all the above items?" summary for a
   * one-summary category. Stored on the local snapshot first (offline-safe)
   * and sent with the snapshot bulk upsert under `sectionSummaries`.
   */
  const handleSectionSummaryChange = useCallback(
    async (category: string, summary: string) => {
      const vid = params.visitId;
      if (!vid) return;
      const key = normalizeCareCategoryKey(category);
      const text = summary.trim();
      const current = sectionSummaryStateRef.current;
      if (((current.sectionSummaries ?? {})[key] ?? '') === text) return;

      const nextSummaries: Record<string, string> = {
        ...(current.sectionSummaries ?? {}),
        // Blank is kept (not deleted) so a later sync tells the API to clear it.
        [key]: text
      };
      const normalizedSummaries = nextSummaries;
      applySectionSummaryState({
        ...current,
        sectionSummaries: normalizedSummaries
      });

      const localSnapshot = await getSnapshotByVisitId(vid);
      if (!localSnapshot) return;
      const wasSynced = localSnapshot.synced === 1;
      const pending: LocalShiftCarePlanSnapshot = {
        ...localSnapshot,
        sectionSummaries: normalizedSummaries,
        synced: 0
      };
      await saveSnapshotLocal(pending);

      if (!navigator.onLine || !isValidVisitUuid(pending.visitId)) return;
      try {
        // Snapshot already on the server: send only the summary. Otherwise
        // send the local items too so the snapshot is created with them.
        const localItems = wasSynced ? [] : await getItemsByVisitId(vid);
        const result = await bulkUpsert(
          buildSnapshotBulkPayload(pending, localItems)
        );
        const latest = (await getSnapshotByVisitId(vid)) ?? pending;
        const unchangedMeanwhile =
          JSON.stringify(latest.sectionSummaries ?? null) ===
          JSON.stringify(normalizedSummaries);
        if (unchangedMeanwhile) {
          await saveSnapshotLocal({
            ...latest,
            ...(result?.snapshot?.oneSummaryCategories !== undefined
              ? { oneSummaryCategories: result.snapshot.oneSummaryCategories }
              : {}),
            synced: 1
          });
        }
        // Items keep their own synced flags; the sync queue sends any left.
      } catch {
        /* kept as unsynced; syncPendingShiftCarePlanData retries */
      }
    },
    [params.visitId, bulkUpsert, applySectionSummaryState]
  );

  const sectionSummaryCategories = sectionSummaryState.oneSummaryCategories;

  // Hide catalog parents that still have sub-items (headers, not checklist rows).
  // Also enrich items with isRequired from System Config (CARE_PLAN_OPTION)
  const allChecklistItems = useMemo(() => {
    const filtered = excludeNonAssignableCarePlanItems(items, carePlanOptionLookup ?? []);
    const options = carePlanOptionLookup ?? [];
    const optionById = new Map(options.map((opt) => [opt.id, opt]));
    // Also create a map by normalized label for fallback matching
    const optionByLabel = new Map(
      options.map((opt) => [opt.label.trim().toLowerCase(), opt])
    );
    return filtered.map((item) => {
      // Try to find matching option by ID first, then by label
      const option = 
        optionById.get(item.sourceLabelKey) || 
        optionByLabel.get(item.label.trim().toLowerCase());
      return {
        ...item,
        isRequired: option?.metadata?.isRequired === true || item.isRequired === true
      };
    });
  }, [items, carePlanOptionLookup]);

  // "If checked, show": linked items stay hidden (and not required) until
  // their trigger is checked.
  const checklistItems = useMemo(
    () => filterVisibleCarePlanItems(allChecklistItems, carePlanOptionLookup ?? []),
    [allChecklistItems, carePlanOptionLookup]
  );

  /**
   * Drops items hidden by "If checked, show" linkage from a full item set
   * (e.g. rows re-read from IndexedDB before submit).
   */
  const filterVisibleItems = useCallback(
    <T extends ShiftCarePlanItemDTO>(rows: T[]): T[] =>
      filterVisibleCarePlanItems(rows, carePlanOptionLookupRef.current ?? []),
    []
  );

  const hasIncompleteItems = areShiftCarePlanItemsIncomplete(
    checklistItems,
    carePlanCategorySettingsByKey,
    sectionSummaryState
  );

  return {
    items: checklistItems,
    /**
     * Every checklist row including ones hidden by "If checked, show"
     * linkage. ShiftCarePlanChecklist applies the linkage itself, so render
     * this list there (filtering twice would drop hidden triggers of chains).
     */
    allItems: allChecklistItems,
    createSnapshotAtClockIn,
    handleItemChange,
    hasIncompleteItems,
    /** One-summary categories + section summaries for this shift. */
    sectionSummaryState,
    /** Same state, always current (for submit-time validation after awaits). */
    getSectionSummaryState: () => sectionSummaryStateRef.current,
    sectionSummaryCategories,
    handleSectionSummaryChange,
    filterVisibleItems,
    /** Snapshot rows due this shift (drives checklist visibility). */
    actionableCount: checklistItems.length,
    hasConfiguredActionableLabels,
    isCarePlanSnapshotReady,
    resolvedCarePlanItemCount
  };
}
