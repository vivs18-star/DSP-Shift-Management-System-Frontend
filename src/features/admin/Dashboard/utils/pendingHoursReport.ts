export type PendingHoursClientBreakdown = {
  clientId: string;
  clientName: string;
  pendingMinutes: number;
  events: number;
};

export type PendingHoursDspBreakdown = {
  dspId: string;
  dspName: string;
  totalPendingMinutes: number;
  queueEvents?: number;
  avgWaitMinutes?: number;
  clientBreakdown?: PendingHoursClientBreakdown[];
};

export type PendingHoursReportData = {
  totalQueueEvents: number;
  totalPendingHours: number;
  dspsAffected?: number;
  dspBreakdown?: PendingHoursDspBreakdown[];
};

export function readPendingHoursReport(
  value: unknown
): PendingHoursReportData | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.totalQueueEvents !== 'number') return undefined;
  if (typeof record.totalPendingHours !== 'number') return undefined;
  return value as PendingHoursReportData;
}
