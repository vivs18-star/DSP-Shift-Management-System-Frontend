import { describe, expect, it } from 'vitest';

import {
  createSilenceFlushDetector,
  rmsFromTimeDomain
} from './silenceFlushDetector';

describe('rmsFromTimeDomain', () => {
  it('returns 0 for an empty buffer', () => {
    expect(rmsFromTimeDomain(new Uint8Array())).toBe(0);
  });

  it('returns near 0 for a silent buffer centered at 128', () => {
    expect(rmsFromTimeDomain(new Uint8Array(8).fill(128))).toBe(0);
  });
});

describe('createSilenceFlushDetector', () => {
  it('does not flush before any speech is heard', () => {
    const detector = createSilenceFlushDetector({
      getRms: () => 0,
      speechRms: 0.03,
      silenceMs: 1000,
      pollMs: 100
    });

    expect(detector.shouldFlush()).toBe(false);
    expect(detector.shouldFlush()).toBe(false);
  });

  it('flushes only after speech followed by the silence window', () => {
    let rms = 0.08;
    const detector = createSilenceFlushDetector({
      getRms: () => rms,
      speechRms: 0.03,
      silenceMs: 300,
      pollMs: 100
    });

    expect(detector.shouldFlush()).toBe(false);

    rms = 0;
    expect(detector.shouldFlush()).toBe(false);
    expect(detector.shouldFlush()).toBe(false);
    expect(detector.shouldFlush()).toBe(true);
  });

  it('resets speech and silence state for the next chunk', () => {
    let rms = 0.08;
    const detector = createSilenceFlushDetector({
      getRms: () => rms,
      speechRms: 0.03,
      silenceMs: 100,
      pollMs: 100
    });

    detector.shouldFlush();
    rms = 0;
    expect(detector.shouldFlush()).toBe(true);

    detector.reset();
    expect(detector.shouldFlush()).toBe(false);
  });
});
