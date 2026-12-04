/**
 * MediaRecorder timeslice blobs after the first are WebM fragments, not complete
 * files. Google speech:recognize needs a full container per request, so we
 * start() without timeslice and stop() after a pause (or chunkMs max) to emit
 * one complete blob.
 */
export type MediaRecorderLike = {
  state: string;
  start: (timeslice?: number) => void;
  stop: () => void;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
};

type TimeoutHandle = ReturnType<typeof setTimeout> | number;
type SetTimeoutFn = (handler: () => void, timeout?: number) => TimeoutHandle;
type ClearTimeoutFn = (handle: TimeoutHandle) => void;

type LoopOptions = {
  createRecorder: () => MediaRecorderLike;
  chunkMs: number;
  firstChunkMs?: number;
  minChunkMs?: number;
  shouldFlush?: () => boolean;
  flushPollMs?: number;
  onChunkStarted?: () => void;
  isActive: () => boolean;
  onChunk: (blob: Blob) => void;
  onStopped: () => void;
  setTimeoutFn?: SetTimeoutFn;
  clearTimeoutFn?: ClearTimeoutFn;
};

export function startCompleteMediaRecorderLoop({
  createRecorder,
  chunkMs,
  firstChunkMs,
  minChunkMs = 0,
  shouldFlush,
  flushPollMs = 100,
  onChunkStarted,
  isActive,
  onChunk,
  onStopped,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout
}: LoopOptions): { stop: () => void } {
  let stopped = false;
  let isFirstChunk = true;
  let maxTimer: TimeoutHandle | null = null;
  let pollTimer: TimeoutHandle | null = null;
  let recorder: MediaRecorderLike | null = null;

  const clearTimers = () => {
    if (maxTimer != null) {
      clearTimeoutFn(maxTimer);
      maxTimer = null;
    }
    if (pollTimer != null) {
      clearTimeoutFn(pollTimer);
      pollTimer = null;
    }
  };

  const stopRecorder = () => {
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  };

  const watchForSilenceFlush = (thisMinMs: number) => {
    if (!shouldFlush) return;

    let elapsedMs = 0;
    const tick = () => {
      pollTimer = null;
      if (stopped || !isActive()) return;
      elapsedMs += flushPollMs;
      // Sample continuously so speech during the min window is not missed,
      // but do not cut the clip until minChunkMs has elapsed.
      if (elapsedMs >= thisMinMs && shouldFlush()) {
        stopRecorder();
        return;
      }
      pollTimer = setTimeoutFn(tick, flushPollMs);
    };

    pollTimer = setTimeoutFn(tick, flushPollMs);
  };

  const recordNext = () => {
    if (stopped || !isActive()) {
      onStopped();
      return;
    }

    const thisChunkMs =
      isFirstChunk && firstChunkMs != null ? firstChunkMs : chunkMs;
    const thisMinMs = Math.min(Math.max(minChunkMs, 0), thisChunkMs);
    isFirstChunk = false;
    onChunkStarted?.();

    recorder = createRecorder();
    recorder.ondataavailable = (event) => {
      if (event.data?.size) onChunk(event.data);
    };
    recorder.onstop = () => {
      clearTimers();
      if (stopped || !isActive()) {
        onStopped();
        return;
      }
      recordNext();
    };
    recorder.start();
    maxTimer = setTimeoutFn(() => {
      maxTimer = null;
      stopRecorder();
    }, thisChunkMs);
    watchForSilenceFlush(thisMinMs);
  };

  recordNext();

  return {
    stop: () => {
      stopped = true;
      clearTimers();
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
        return;
      }
      onStopped();
    }
  };
}
