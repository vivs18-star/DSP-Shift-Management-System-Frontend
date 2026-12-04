import { formatTime12Hour } from '@/helper/dateUtils';

import type { PauseInterval } from './activeShiftControls';

export const formatPauseDurationLabel = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(minutes);
  const ss = String(secs).padStart(2, '0');
  if (hours <= 0) return `${mm}m${ss}s`;
  return `${hours}h${String(minutes).padStart(2, '0')}m${ss}s`;
};

export const pauseIntervalLabelKey = (
  kind: PauseInterval['kind']
): 'lunchN' | 'breakN' | 'adminN' => {
  if (kind === 'lunch') return 'lunchN';
  if (kind === 'admin') return 'adminN';
  return 'breakN';
};

export const formatPauseIntervalChip = (
  interval: PauseInterval,
  label: string,
  inProgressLabel: string
): string => {
  const start = formatTime12Hour(interval.startedAt);
  const end = interval.endedAt
    ? formatTime12Hour(interval.endedAt)
    : inProgressLabel;
  const duration = formatPauseDurationLabel(interval.durationSeconds);
  return `${label} · ${start}–${end} (${duration})`;
};

export const sumPauseIntervals = (
  intervals: PauseInterval[],
  kind: PauseInterval['kind']
): number =>
  intervals
    .filter((row) => row.kind === kind)
    .reduce((sum, row) => sum + row.durationSeconds, 0);

export const PAUSE_INTERVAL_CHIP_MAX = {
  mobile: 2,
  desktop: 3
} as const;
