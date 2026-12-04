import { describe, expect, it } from 'vitest';

import {
  ANNOUNCEMENTS_QA_OVERRIDES,
  ANNOUNCEMENTS_QA_STATE_PARAM,
  ANNOUNCEMENTS_QA_STATE_PARAM_ALIAS,
  ANNOUNCEMENTS_QA_STATE_PARAM_SHORT
} from '@/features/Caregiver/Main/utils/announcementsQaOverride';

import qaHooks from '../qa/hooks.json';

// Mirrors APP_UPDATE_BANNER_PREVIEW_PARAM in src/providers/AppUpdateProvider.tsx
// (not imported here so this test does not load the React provider).
const APP_UPDATE_BANNER_PREVIEW_PARAM = 'show-update-banner';

type QaHook = { param: string; values: string[]; where: string; what: string };

const hooks = qaHooks as QaHook[];
const find = (param: string) => hooks.find((hook) => hook.param === param);

/**
 * qa/hooks.json is what QA tours read for switch names (#1044). These checks
 * keep it in step with the names and values the code actually reads.
 */
describe('qa/hooks.json', () => {
  it('has the documented shape with one entry per switch', () => {
    expect(Array.isArray(hooks)).toBe(true);
    for (const hook of hooks) {
      expect(typeof hook.param).toBe('string');
      expect(hook.param.length).toBeGreaterThan(0);
      expect(Array.isArray(hook.values)).toBe(true);
      expect(hook.values.length).toBeGreaterThan(0);
      expect(typeof hook.where).toBe('string');
      expect(typeof hook.what).toBe('string');
    }
    const params = hooks.map((hook) => hook.param);
    expect(new Set(params).size).toBe(params.length);
  });

  it('lists the announcements switch under its canonical name only', () => {
    const hook = find(ANNOUNCEMENTS_QA_STATE_PARAM);
    expect(hook?.values).toEqual([...ANNOUNCEMENTS_QA_OVERRIDES]);
    expect(hook?.where).toBe('/dsp/main');
    expect(find(ANNOUNCEMENTS_QA_STATE_PARAM_ALIAS)).toBeUndefined();
    expect(find(ANNOUNCEMENTS_QA_STATE_PARAM_SHORT)).toBeUndefined();
  });

  it('lists the update banner preview switch', () => {
    const hook = find(APP_UPDATE_BANNER_PREVIEW_PARAM);
    expect(hook?.values).toEqual(['1', 'true']);
  });
});
