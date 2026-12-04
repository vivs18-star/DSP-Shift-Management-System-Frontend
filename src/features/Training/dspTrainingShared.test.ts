import { ROUTES } from '@constant/routesPath';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@api/repositories/trainingTts', () => ({
  trainingTtsRepository: { synthesize: vi.fn() }
}));

import {
  DEFAULT_TRAINING_MODULE,
  getTrainingModulePath,
  isNeuralTtsDisabledStatus,
  parseTrainingModuleFromPath,
  VISIBLE_TRAINING_MODULES
} from './dspTrainingShared';

describe('isNeuralTtsDisabledStatus', () => {
  it('falls back to the browser voice when the request is blocked', () => {
    expect(
      isNeuralTtsDisabledStatus({
        isAxiosError: true,
        code: 'ERR_NETWORK',
        message: 'Network Error',
        request: {}
      })
    ).toBe(true);
  });

  it('falls back when the API has no voice configured or times out', () => {
    for (const status of [502, 503, 504]) {
      expect(isNeuralTtsDisabledStatus({ response: { status } })).toBe(true);
    }
  });

  it('keeps trying the natural voice for other errors and cancellations', () => {
    for (const status of [400, 401, 500]) {
      expect(isNeuralTtsDisabledStatus({ response: { status } })).toBe(false);
    }
    expect(
      isNeuralTtsDisabledStatus({
        __CANCEL__: true,
        isAxiosError: true,
        code: 'ERR_CANCELED',
        request: {}
      })
    ).toBe(false);
    expect(isNeuralTtsDisabledStatus(new Error('boom'))).toBe(false);
    expect(isNeuralTtsDisabledStatus(undefined)).toBe(false);
  });
});

describe('DSP training modules', () => {
  it('exposes the live walkthrough modules in sidebar order', () => {
    expect(VISIBLE_TRAINING_MODULES).toEqual([
      'main',
      'events',
      'current-shift',
      'messages',
      'action-center',
      'forms',
      'training-hub',
      'my-tickets'
    ]);
    expect(DEFAULT_TRAINING_MODULE).toBe('main');
  });

  it('builds hyphenated training paths for new modules', () => {
    expect(getTrainingModulePath('current-shift')).toBe(
      `${ROUTES.DSP_TRAINING.path}/current-shift`
    );
    expect(getTrainingModulePath('training-hub')).toBe(
      `${ROUTES.DSP_TRAINING.path}/training-hub`
    );
    expect(getTrainingModulePath('my-tickets')).toBe(
      `${ROUTES.DSP_TRAINING.path}/my-tickets`
    );
  });

  it('redirects legacy dashboard and shifts paths to the live modules', () => {
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/dashboard`)
    ).toBe('main');
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/shifts`)
    ).toBe('current-shift');
  });

  it('parses current module path segments', () => {
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/main`)
    ).toBe('main');
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/events`)
    ).toBe('events');
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/current-shift`)
    ).toBe('current-shift');
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/training-hub`)
    ).toBe('training-hub');
    expect(
      parseTrainingModuleFromPath(`${ROUTES.DSP_TRAINING.path}/my-tickets`)
    ).toBe('my-tickets');
  });
});
