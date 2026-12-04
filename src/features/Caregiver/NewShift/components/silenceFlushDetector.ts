export type SilenceFlushDetector = {
  reset: () => void;
  shouldFlush: () => boolean;
};

export function rmsFromTimeDomain(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;

  let sum = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const normalized = (bytes[i] - 128) / 128;
    sum += normalized * normalized;
  }
  return Math.sqrt(sum / bytes.length);
}

/**
 * Flush a cloud speech chunk after speech is heard and then silence lasts
 * `silenceMs`. Short isolated clips are the main cause of dropped words and
 * false periods from automatic punctuation.
 */
export function createSilenceFlushDetector({
  getRms,
  speechRms,
  silenceMs,
  pollMs
}: {
  getRms: () => number;
  speechRms: number;
  silenceMs: number;
  pollMs: number;
}): SilenceFlushDetector {
  let heardSpeech = false;
  let silentMs = 0;

  return {
    reset: () => {
      heardSpeech = false;
      silentMs = 0;
    },
    shouldFlush: () => {
      const rms = getRms();
      if (rms >= speechRms) {
        heardSpeech = true;
        silentMs = 0;
        return false;
      }
      if (!heardSpeech) return false;
      silentMs += pollMs;
      return silentMs >= silenceMs;
    }
  };
}
