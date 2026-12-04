// @vitest-environment jsdom
import { ROUTES } from '@constant/routesPath';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@api/repositories/trainingTts', () => ({
  trainingTtsRepository: { synthesize: vi.fn() }
}));

import { resolveTrainingNavigation } from './trainingLink';

describe('resolveTrainingNavigation', () => {
  it('returns null for empty or non-training links', () => {
    expect(resolveTrainingNavigation()).toBeNull();
    expect(resolveTrainingNavigation('/dsp/main')).toBeNull();
  });

  it('opens full training when no module is present', () => {
    expect(resolveTrainingNavigation(ROUTES.DSP_TRAINING.path)).toBe(
      `${ROUTES.DSP_TRAINING.path}?mode=full`
    );
  });

  it('opens a module walkthrough for live DSP modules', () => {
    expect(
      resolveTrainingNavigation(`${ROUTES.DSP_TRAINING.path}/current-shift`)
    ).toBe(`${ROUTES.DSP_TRAINING.path}/current-shift?mode=module`);
    expect(
      resolveTrainingNavigation(`${ROUTES.DSP_TRAINING.path}/training-hub`)
    ).toBe(`${ROUTES.DSP_TRAINING.path}/training-hub?mode=module`);
    expect(
      resolveTrainingNavigation(`${ROUTES.DSP_TRAINING.path}/my-tickets`)
    ).toBe(`${ROUTES.DSP_TRAINING.path}/my-tickets?mode=module`);
  });

  it('maps legacy Help Chat links onto the live modules', () => {
    expect(
      resolveTrainingNavigation(`${ROUTES.DSP_TRAINING.path}/dashboard`)
    ).toBe(`${ROUTES.DSP_TRAINING.path}/main?mode=module`);
    expect(
      resolveTrainingNavigation(`${ROUTES.DSP_TRAINING.path}/shifts`)
    ).toBe(`${ROUTES.DSP_TRAINING.path}/current-shift?mode=module`);
  });
});
