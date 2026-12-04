export type CompletedShiftsLockUnit = 'MINUTES' | 'HOURS' | 'DAYS';

export type CompletedShiftsLockSettings = {
  completedShiftsLockValue?: number | null;
  completedShiftsLockUnit?: CompletedShiftsLockUnit | string | null;
};

export function completedShiftLockDurationMs(
  value: number | null | undefined,
  unit: CompletedShiftsLockUnit | string | null | undefined
): number | null {
  if (value == null || value <= 0 || !unit) return null;

  switch (unit) {
    case 'MINUTES':
      return value * 60 * 1000;
    case 'HOURS':
      return value * 60 * 60 * 1000;
    case 'DAYS':
      return value * 24 * 60 * 60 * 1000;
    default:
      return null;
  }
}

export function isCompletedShiftLocked(
  submittedAt: string | Date | null | undefined,
  settings: CompletedShiftsLockSettings | null | undefined,
  now: Date = new Date()
): boolean {
  if (!submittedAt || !settings) return false;

  const durationMs = completedShiftLockDurationMs(
    settings.completedShiftsLockValue ?? null,
    settings.completedShiftsLockUnit ?? null
  );
  if (durationMs == null) return false;

  const submittedMs = new Date(submittedAt).getTime();
  if (Number.isNaN(submittedMs)) return false;

  return now.getTime() >= submittedMs + durationMs;
}

export function getCompletedShiftLockExpiresAt(
  submittedAt: string | Date | null | undefined,
  settings: CompletedShiftsLockSettings | null | undefined
): Date | null {
  if (!submittedAt || !settings) return null;

  const durationMs = completedShiftLockDurationMs(
    settings.completedShiftsLockValue ?? null,
    settings.completedShiftsLockUnit ?? null
  );
  if (durationMs == null) return null;

  const submittedMs = new Date(submittedAt).getTime();
  if (Number.isNaN(submittedMs)) return null;

  return new Date(submittedMs + durationMs);
}
