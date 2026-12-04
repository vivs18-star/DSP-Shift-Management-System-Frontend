export const VIDEO_WATCH_PROGRESS_KEY = 'training-hub-video-progress';
export const VIDEO_WATCH_PROGRESS_EVENT = 'training-hub-video-progress-updated';

const MIN_SAVE_SECONDS = 5;
const COMPLETE_RATIO = 0.92;
const COMPLETE_REMAINING_SECONDS = 8;

export type VideoWatchProgress = {
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: number;
};

type ProgressMap = Record<string, VideoWatchProgress>;

const storageKey = (userId: string) =>
  `${VIDEO_WATCH_PROGRESS_KEY}:${userId || 'anon'}`;

const readMap = (userId: string): ProgressMap => {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as ProgressMap;
  } catch {
    return {};
  }
};

const writeMap = (userId: string, map: ProgressMap) => {
  localStorage.setItem(storageKey(userId), JSON.stringify(map));
  window.dispatchEvent(new Event(VIDEO_WATCH_PROGRESS_EVENT));
};

export const isVideoWatchComplete = (
  positionSeconds: number,
  durationSeconds: number
): boolean => {
  if (!Number.isFinite(positionSeconds) || !Number.isFinite(durationSeconds)) {
    return false;
  }
  if (durationSeconds <= 0) return false;
  if (positionSeconds / durationSeconds >= COMPLETE_RATIO) return true;
  return durationSeconds - positionSeconds <= COMPLETE_REMAINING_SECONDS;
};

export const videoWatchPercent = (
  progress: VideoWatchProgress | null | undefined
): number => {
  if (!progress?.durationSeconds || progress.durationSeconds <= 0) return 0;
  return Math.min(
    100,
    Math.max(
      0,
      Math.round((progress.positionSeconds / progress.durationSeconds) * 100)
    )
  );
};

export const getVideoWatchProgress = (
  userId: string,
  contentId: string
): VideoWatchProgress | null => {
  const entry = readMap(userId)[contentId];
  return entry ?? null;
};

export const listInProgressVideoWatches = (
  userId: string
): Array<VideoWatchProgress & { contentId: string }> =>
  Object.entries(readMap(userId))
    .filter(
      ([, entry]) =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        Number.isFinite(entry.positionSeconds) &&
        entry.positionSeconds >= MIN_SAVE_SECONDS &&
        !isVideoWatchComplete(entry.positionSeconds, entry.durationSeconds)
    )
    .map(([contentId, entry]) => ({ contentId, ...entry }))
    .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

export const saveVideoWatchProgress = (
  userId: string,
  contentId: string,
  positionSeconds: number,
  durationSeconds: number
): void => {
  if (!userId || !contentId) return;
  if (!Number.isFinite(positionSeconds) || positionSeconds < MIN_SAVE_SECONDS) {
    return;
  }
  const duration = Number.isFinite(durationSeconds) ? durationSeconds : 0;
  const map = readMap(userId);
  if (duration > 0 && isVideoWatchComplete(positionSeconds, duration)) {
    if (!(contentId in map)) return;
    delete map[contentId];
    writeMap(userId, map);
    return;
  }
  map[contentId] = {
    positionSeconds: Math.floor(positionSeconds),
    durationSeconds: Math.floor(duration),
    updatedAt: Date.now()
  };
  writeMap(userId, map);
};

export const clearVideoWatchProgress = (
  userId: string,
  contentId: string
): void => {
  const map = readMap(userId);
  if (!(contentId in map)) return;
  delete map[contentId];
  writeMap(userId, map);
};
