import { describe, expect, it, vi } from 'vitest';

import {
  startCompleteMediaRecorderLoop,
  type MediaRecorderLike
} from './completeMediaRecorderLoop';

function createFakeRecorder(): MediaRecorderLike & {
  startCalls: Array<number | undefined>;
} {
  const startCalls: Array<number | undefined> = [];
  const recorder: MediaRecorderLike & {
    startCalls: Array<number | undefined>;
  } = {
    state: 'inactive',
    startCalls,
    start: (timeslice?: number) => {
      startCalls.push(timeslice);
      recorder.state = 'recording';
    },
    stop: () => {
      recorder.state = 'inactive';
      recorder.ondataavailable?.({ data: new Blob(['chunk']) });
      recorder.onstop?.();
    },
    ondataavailable: null,
    onstop: null
  };
  return recorder;
}

describe('startCompleteMediaRecorderLoop', () => {
  it('starts MediaRecorder without a timeslice so each blob is a complete file', () => {
    const timeouts: Array<() => void> = [];
    const recorder = createFakeRecorder();
    const onChunk = vi.fn();

    startCompleteMediaRecorderLoop({
      createRecorder: () => recorder,
      chunkMs: 1500,
      isActive: () => true,
      onChunk,
      onStopped: vi.fn(),
      setTimeoutFn: (fn) => {
        timeouts.push(fn);
        return 1;
      },
      clearTimeoutFn: vi.fn()
    });

    expect(recorder.startCalls).toEqual([undefined]);
    timeouts[0]();
    expect(onChunk).toHaveBeenCalledTimes(1);
  });

  it('flushes after minChunkMs when shouldFlush becomes true', () => {
    const timeouts: Array<{ fn: () => void; ms: number }> = [];
    const recorder = createFakeRecorder();
    const onChunk = vi.fn();
    let silent = false;

    startCompleteMediaRecorderLoop({
      createRecorder: () => recorder,
      chunkMs: 10000,
      minChunkMs: 250,
      flushPollMs: 100,
      shouldFlush: () => silent,
      isActive: () => true,
      onChunk,
      onStopped: vi.fn(),
      setTimeoutFn: (fn, ms = 0) => {
        timeouts.push({ fn, ms });
        return timeouts.length;
      },
      clearTimeoutFn: vi.fn()
    });

    const runLatestPoll = () => {
      const latest = [...timeouts].reverse().find((item) => item.ms === 100);
      latest?.fn();
    };

    silent = true;
    runLatestPoll();
    runLatestPoll();
    expect(onChunk).not.toHaveBeenCalled();
    runLatestPoll();
    expect(onChunk).toHaveBeenCalledTimes(1);
  });

  it('does not flush from silence before minChunkMs', () => {
    const timeouts: Array<{ fn: () => void; ms: number }> = [];
    const recorder = createFakeRecorder();
    const onChunk = vi.fn();

    startCompleteMediaRecorderLoop({
      createRecorder: () => recorder,
      chunkMs: 10000,
      minChunkMs: 250,
      flushPollMs: 100,
      shouldFlush: () => true,
      isActive: () => true,
      onChunk,
      onStopped: vi.fn(),
      setTimeoutFn: (fn, ms = 0) => {
        timeouts.push({ fn, ms });
        return timeouts.length;
      },
      clearTimeoutFn: vi.fn()
    });

    const runLatestPoll = () => {
      const latest = [...timeouts].reverse().find((item) => item.ms === 100);
      latest?.fn();
    };

    runLatestPoll();
    runLatestPoll();
    expect(onChunk).not.toHaveBeenCalled();
  });
});
