import { useEffect, useMemo, useState } from 'react';

import { WorkflowLogDTO } from '@api/types/workflow.dto';
import { useGetWorkflowLogs } from '@api/workflow';

const PAGE_SIZE = 10;
const LOG_FETCH_LIMIT = 500;

export type WorkflowLogStatusTab =
  | 'all'
  | 'SUCCESS'
  | 'FAILED'
  | 'SKIPPED'
  | 'SCHEDULED';

function logTime(log: Pick<WorkflowLogDTO, 'triggeredAt'>): number {
  const time = new Date(log.triggeredAt).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function logGroupKey(log: WorkflowLogDTO): string {
  return log.rootLogId || log.executionId || log.parentLogId || log.id;
}

function mergeStepResults(logs: WorkflowLogDTO[]) {
  const seen = new Set<string>();
  return logs
    .flatMap((log) => log.stepResults ?? [])
    .filter((step) => {
      const key = `${step.stepId}:${step.type}:${step.label}:${step.scheduledJobId ?? ''}:${step.scheduledFor ?? ''}:${step.detail ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function resolveGroupedStatus(logs: WorkflowLogDTO[]): string {
  if (logs.some((log) => log.status === 'FAILED')) return 'FAILED';
  const latest = logs[logs.length - 1]?.status;
  if (latest === 'SUCCESS') return 'SUCCESS';
  if (latest === 'SCHEDULED' || latest === 'WAITING') return latest;
  if (logs.every((log) => log.status === 'SKIPPED')) return 'SKIPPED';
  if (logs.every((log) => log.status === 'SUCCESS')) return 'SUCCESS';
  if (logs.some((log) => log.status === 'SCHEDULED')) return 'SCHEDULED';
  if (logs.some((log) => log.status === 'WAITING')) return 'WAITING';
  return latest ?? 'SUCCESS';
}

function latestCompletedAt(logs: WorkflowLogDTO[]): string | null {
  const completed = logs
    .map((log) => log.completedAt)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  return completed[0] ?? null;
}

function firstError(logs: WorkflowLogDTO[]): string | null {
  return logs.find((log) => log.errorMessage)?.errorMessage ?? null;
}

function groupWorkflowLogs(rows: WorkflowLogDTO[]): WorkflowLogDTO[] {
  const groups = new Map<string, WorkflowLogDTO[]>();
  rows.forEach((log) => {
    const key = logGroupKey(log);
    groups.set(key, [...(groups.get(key) ?? []), log]);
  });

  return [...groups.values()]
    .map((logs) => {
      const sorted = [...logs].sort((a, b) => logTime(a) - logTime(b));
      const parent =
        sorted.find((log) => !log.parentLogId) ??
        sorted.find((log) => log.id === sorted[0]?.rootLogId) ??
        sorted[0];
      const childLogs = sorted.filter((log) => log.id !== parent.id);

      return {
        ...parent,
        executionId: parent.executionId ?? sorted[0]?.executionId,
        rootLogId: parent.rootLogId ?? parent.id,
        status: resolveGroupedStatus(sorted),
        completedAt: latestCompletedAt(sorted),
        errorMessage: firstError(sorted),
        stepResults: mergeStepResults(sorted),
        childLogs,
        executionLogIds: sorted.map((log) => log.id)
      };
    })
    .sort((a, b) => logTime(b) - logTime(a));
}

export function useWorkflowLogs(workflowId: string | null, isOpen: boolean) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<WorkflowLogStatusTab>('all');

  const params = useMemo(
    () => ({
      page: 1,
      limit: LOG_FETCH_LIMIT,
      ...(statusFilter !== 'all' ? { status: statusFilter } : {})
    }),
    [statusFilter]
  );

  const query = useGetWorkflowLogs(
    workflowId ?? '',
    params,
    Boolean(isOpen && workflowId)
  );

  useEffect(() => {
    if (isOpen && workflowId) {
      setPage(1);
      setStatusFilter('all');
    }
  }, [isOpen, workflowId]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const sourceRows = (query.data?.rows ?? []) as WorkflowLogDTO[];
  const groupedRows = useMemo(
    () => groupWorkflowLogs(sourceRows),
    [sourceRows]
  );
  const total = groupedRows.length;
  const rows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return groupedRows.slice(start, start + PAGE_SIZE);
  }, [groupedRows, page]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > maxPage) setPage(maxPage);
  }, [page, total]);

  return {
    query,
    rows,
    total,
    page,
    setPage,
    statusFilter,
    setStatusFilter,
    pageSize: PAGE_SIZE,
    params,
    isLoading: query.isLoading,
    isFetching: query.isFetching
  };
}
