import { useCallback, useEffect, useState } from 'react';

import {
  fetchHandoffRecap,
  useAcknowledgeShiftHandoff,
  useGetShiftHandoff
} from '@api/handoff';

import { getFormById, updateFormOffline } from '@/db';
import { getItemsByVisitId } from '@/db/shiftCarePlan';
import { getEvidenceByShiftId } from '@/db/shiftEvidence';
import type { NewShiftSchemaType, ShiftLogType } from '@/types';

import type { HandoffRecapDTO } from '@api/types/handoff.dto';

const BREAK_LOG_STATUSES = new Set([
  'LUNCH_START',
  'LUNCH_END',
  'BREAK_START',
  'BREAK_END'
]);

const parseShiftLogs = (value: unknown): ShiftLogType[] => {
  if (Array.isArray(value)) return value as ShiftLogType[];
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as ShiftLogType[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

async function buildOfflineHandoffRecap(params: {
  targetVisitId: string;
  sourceVisitId: string;
}): Promise<HandoffRecapDTO | null> {
  const targetVisit = await getFormById(params.targetVisitId);
  const sourceVisit = await getFormById(params.sourceVisitId);
  if (!targetVisit || !sourceVisit) return null;

  const sourceEnded =
    Boolean(sourceVisit.endedAt) || sourceVisit.status === 'COMPLETED';
  if (!sourceEnded) return null;

  const items = await getItemsByVisitId(params.sourceVisitId);
  const evidence = await getEvidenceByShiftId(params.sourceVisitId);
  const shiftLogs = parseShiftLogs(sourceVisit.shiftLogs);

  const completed = items.filter((i) => i.status === 'COMPLETED').length;
  const skipped = items.filter((i) => i.status === 'SKIPPED').length;
  const pending = items.filter((i) => i.status === 'PENDING').length;

  const clientName =
    sourceVisit.clientName?.trim() ||
    `${sourceVisit.patient?.firstName ?? ''} ${sourceVisit.patient?.lastName ?? ''}`.trim() ||
    'Client';

  const sourceDspName =
    (
      sourceVisit as NewShiftSchemaType & {
        dsp?: { firstName?: string; lastName?: string };
      }
    ).dsp ?? null;

  return {
    targetVisitId: params.targetVisitId,
    sourceVisitId: params.sourceVisitId,
    clientId: String(sourceVisit.clientId ?? targetVisit.clientId ?? ''),
    clientName,
    sourceDsp: {
      id: String((sourceVisit as { dspId?: string }).dspId ?? 'unknown'),
      firstName: sourceDspName?.firstName ?? 'DSP',
      lastName: sourceDspName?.lastName ?? ''
    },
    shiftWindow: {
      startedAt: sourceVisit.startedAt ?? '',
      endedAt: sourceVisit.endedAt || null
    },
    carePlanSummary: {
      total: items.length,
      completed,
      skipped,
      pending,
      items: items.map((item) => ({
        id: item.id,
        label: item.label,
        status: item.status,
        comment: item.comment
      }))
    },
    notes: evidence
      .filter((row) => ['NOTEPAD', 'NOTE', 'VOICE'].includes(row.type))
      .map((row) => ({
        id: row.id,
        type: row.type as HandoffRecapDTO['notes'][number]['type'],
        content:
          row.type === 'VOICE'
            ? row.transcriptText || row.content || 'Voice note recorded'
            : row.content,
        transcriptText: row.transcriptText ?? null,
        createdAt: row.createdAt
      })),
    breakLog: shiftLogs
      .filter((log) => log.status && BREAK_LOG_STATUSES.has(log.status))
      .map((log) => ({
        event: log.status as string,
        timestamp: String(log.timestamp ?? '')
      })),
    acknowledgedAt: targetVisit.handoffAcknowledgedAt ?? null,
    generatedAt: new Date().toISOString()
  };
}

export function useShiftHandoff(params: {
  visitId?: string;
  handoffSourceVisitId?: string | null;
  handoffAcknowledgedAt?: string | null;
  shiftRunning: boolean;
}) {
  const [dismissedPending, setDismissedPending] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [localAcknowledgedAt, setLocalAcknowledgedAt] = useState<string | null>(
    null
  );
  const [cachedRecap, setCachedRecap] = useState<HandoffRecapDTO | null>(null);

  const acknowledgedAt =
    params.handoffAcknowledgedAt ?? localAcknowledgedAt ?? null;
  const isAcknowledged = Boolean(acknowledgedAt);
  const hasHandoff = Boolean(params.handoffSourceVisitId);

  const shouldAutoFetch =
    params.shiftRunning &&
    Boolean(params.visitId) &&
    hasHandoff &&
    !isAcknowledged &&
    !dismissedPending;

  const {
    data: onlineRecap,
    isLoading: isOnlineLoading,
    isError,
    refetch
  } = useGetShiftHandoff(params.visitId, shouldAutoFetch && navigator.onLine);

  const { mutateAsync: acknowledgeOnline, isPending: isAcknowledging } =
    useAcknowledgeShiftHandoff();

  useEffect(() => {
    if (!shouldAutoFetch || navigator.onLine) return;
    if (!params.visitId || !params.handoffSourceVisitId) return;

    let cancelled = false;
    void buildOfflineHandoffRecap({
      targetVisitId: params.visitId,
      sourceVisitId: params.handoffSourceVisitId
    }).then((recap) => {
      if (!cancelled && recap) setCachedRecap(recap);
    });

    return () => {
      cancelled = true;
    };
  }, [shouldAutoFetch, params.visitId, params.handoffSourceVisitId]);

  useEffect(() => {
    const recap = onlineRecap ?? null;
    if (recap) setCachedRecap(recap);
  }, [onlineRecap]);

  const recap = cachedRecap;

  const mode = isAcknowledged ? 'review' : 'acknowledge';

  const isOpen =
    (shouldAutoFetch &&
      !isError &&
      (Boolean(recap) || (isOnlineLoading && !recap))) ||
    (isReviewOpen && isAcknowledged && (Boolean(recap) || reviewLoading));

  const loadReviewRecap = useCallback(async () => {
    if (!params.visitId || !params.handoffSourceVisitId) return null;

    if (cachedRecap) return cachedRecap;

    const offline = await buildOfflineHandoffRecap({
      targetVisitId: params.visitId,
      sourceVisitId: params.handoffSourceVisitId
    });
    if (offline) {
      setCachedRecap(offline);
      return offline;
    }

    if (navigator.onLine) {
      const online = await fetchHandoffRecap(params.visitId);
      if (online) {
        setCachedRecap(online);
        return online;
      }
    }

    return null;
  }, [cachedRecap, params.visitId, params.handoffSourceVisitId]);

  const closeModal = useCallback(() => {
    if (isAcknowledged) {
      setIsReviewOpen(false);
      return;
    }
    setDismissedPending(true);
  }, [isAcknowledged]);

  const openReview = useCallback(async () => {
    setIsReviewOpen(true);
    if (cachedRecap) return;

    setReviewLoading(true);
    try {
      await loadReviewRecap();
    } finally {
      setReviewLoading(false);
    }
  }, [cachedRecap, loadReviewRecap]);

  const acknowledge = useCallback(async () => {
    if (!params.visitId) return;

    let ackAt = new Date().toISOString();
    if (navigator.onLine) {
      const result = await acknowledgeOnline(params.visitId);
      ackAt = result?.acknowledgedAt ?? ackAt;
    }

    setLocalAcknowledgedAt(ackAt);
    await updateFormOffline({
      id: params.visitId,
      handoffAcknowledgedAt: ackAt
    } as NewShiftSchemaType);

    setDismissedPending(true);
    setIsReviewOpen(false);
  }, [acknowledgeOnline, params.visitId]);

  const isLoading =
    (shouldAutoFetch && isOnlineLoading && !recap) ||
    (isReviewOpen && reviewLoading && !recap);

  return {
    recap,
    isOpen,
    mode: mode as 'acknowledge' | 'review',
    showAcknowledgedButton: params.shiftRunning && hasHandoff && isAcknowledged,
    openReview,
    closeModal,
    acknowledge,
    isLoading,
    isAcknowledging,
    hasError: shouldAutoFetch && isError,
    retry: refetch
  };
}
