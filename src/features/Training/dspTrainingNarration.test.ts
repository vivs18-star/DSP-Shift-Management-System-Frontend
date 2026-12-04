// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@api/repositories/trainingTts', () => ({
  trainingTtsRepository: { synthesize: vi.fn() }
}));

type Shared = typeof import('./dspTrainingShared');

const corsError = {
  isAxiosError: true,
  code: 'ERR_NETWORK',
  message: 'Network Error',
  request: {}
};

class FakeUtterance {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

const installSpeechSynthesis = (speak: (utterance: FakeUtterance) => void) => {
  const synthesis = {
    getVoices: () => [
      {
        name: 'Google US English',
        lang: 'en-US',
        voiceURI: 'Google US English',
        localService: false
      }
    ],
    speak: vi.fn(speak),
    resume: vi.fn(),
    pause: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    speaking: false,
    pending: false
  };
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: synthesis
  });
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return synthesis;
};

const flush = async () => {
  await vi.advanceTimersByTimeAsync(100);
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve();
  }
};

const load = async () => {
  vi.resetModules();
  const shared: Shared = await import('./dspTrainingShared');
  const { trainingTtsRepository } = await import(
    '@api/repositories/trainingTts'
  );
  vi.mocked(trainingTtsRepository.synthesize).mockRejectedValue(corsError);
  return { shared, synthesize: vi.mocked(trainingTtsRepository.synthesize) };
};

describe('training narration fallback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  });

  it('speaks with the browser voice and shows the playing state when TTS is blocked', async () => {
    const synthesis = installSpeechSynthesis((utterance) =>
      utterance.onstart?.()
    );
    const { shared, synthesize } = await load();
    const speaking: boolean[] = [];
    const unavailable: boolean[] = [];
    shared.subscribeTrainingSpeaking((value) => speaking.push(value));
    shared.subscribeTrainingNarrationUnavailable((value) =>
      unavailable.push(value)
    );

    shared.speakTrainingNarration('Welcome to Main.');
    await flush();

    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    expect(speaking.at(-1)).toBe(true);
    expect(shared.isTrainingNarrationUnavailable()).toBe(false);
    expect(unavailable).toEqual([]);

    // The session stays on the browser voice: no second blocked request.
    shared.speakTrainingNarration('Next step.');
    await flush();
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(synthesis.speak).toHaveBeenCalledTimes(2);

    shared.cancelTrainingNarration();
    expect(synthesis.cancel).toHaveBeenCalled();
    expect(speaking.at(-1)).toBe(false);
  });

  it('reports the guide as unavailable when the browser has no speech synthesis', async () => {
    const { shared } = await load();
    const unavailable: boolean[] = [];
    shared.subscribeTrainingNarrationUnavailable((value) =>
      unavailable.push(value)
    );

    shared.speakTrainingNarration('Welcome to Main.');
    await flush();

    expect(shared.isTrainingNarrationUnavailable()).toBe(true);
    expect(unavailable).toEqual([true]);

    shared.cancelTrainingNarration();
    expect(shared.isTrainingNarrationUnavailable()).toBe(false);
  });

  it('reports the guide as unavailable when browser speech is not allowed', async () => {
    installSpeechSynthesis((utterance) =>
      utterance.onerror?.({ error: 'not-allowed' })
    );
    const { shared } = await load();

    shared.speakTrainingNarration('Welcome to Main.');
    await flush();

    expect(shared.isTrainingNarrationUnavailable()).toBe(true);
  });

  it('does not treat an interrupted utterance as a failure', () => {
    return load().then(({ shared }) => {
      expect(shared.isBrowserSpeechFailure('interrupted')).toBe(false);
      expect(shared.isBrowserSpeechFailure('canceled')).toBe(false);
      expect(shared.isBrowserSpeechFailure('not-allowed')).toBe(true);
      expect(shared.isBrowserSpeechFailure('synthesis-failed')).toBe(true);
      expect(shared.isBrowserSpeechFailure(undefined)).toBe(false);
    });
  });
});
