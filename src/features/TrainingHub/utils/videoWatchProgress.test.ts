import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  clearVideoWatchProgress,
  getVideoWatchProgress,
  isVideoWatchComplete,
  listInProgressVideoWatches,
  saveVideoWatchProgress,
  videoWatchPercent
} from './videoWatchProgress';

const USER = 'user-1';
const VIDEO = 'video-1';

const memory = new Map<string, string>();

beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
      clear: () => memory.clear()
    }
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { dispatchEvent: () => true }
  });
});

afterEach(() => {
  memory.clear();
});

describe('videoWatchProgress', () => {
  it('does not save very early playback', () => {
    saveVideoWatchProgress(USER, VIDEO, 3, 600);
    expect(getVideoWatchProgress(USER, VIDEO)).toBeNull();
  });

  it('saves mid-watch position and lists it for continue watching', () => {
    saveVideoWatchProgress(USER, VIDEO, 120, 600);
    expect(getVideoWatchProgress(USER, VIDEO)?.positionSeconds).toBe(120);
    expect(videoWatchPercent(getVideoWatchProgress(USER, VIDEO))).toBe(20);
    expect(listInProgressVideoWatches(USER)[0]?.contentId).toBe(VIDEO);
  });

  it('clears progress when the video is nearly finished', () => {
    saveVideoWatchProgress(USER, VIDEO, 120, 600);
    saveVideoWatchProgress(USER, VIDEO, 580, 600);
    expect(getVideoWatchProgress(USER, VIDEO)).toBeNull();
    expect(listInProgressVideoWatches(USER)).toHaveLength(0);
    expect(isVideoWatchComplete(580, 600)).toBe(true);
  });

  it('clears progress on explicit dismiss', () => {
    saveVideoWatchProgress(USER, VIDEO, 90, 400);
    clearVideoWatchProgress(USER, VIDEO);
    expect(getVideoWatchProgress(USER, VIDEO)).toBeNull();
  });

  it('skips malformed saved entries instead of throwing (#1057)', () => {
    memory.set(
      `training-hub-video-progress:${USER}`,
      JSON.stringify({
        broken: null,
        text: 'x',
        [VIDEO]: { positionSeconds: 120, durationSeconds: 600, updatedAt: 1 }
      })
    );
    expect(() => listInProgressVideoWatches(USER)).not.toThrow();
    expect(listInProgressVideoWatches(USER).map((w) => w.contentId)).toEqual([
      VIDEO
    ]);
  });
});
