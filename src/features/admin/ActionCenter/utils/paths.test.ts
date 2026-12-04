import { describe, expect, it } from 'vitest';

import {
  ACTION_ITEM_QUERY_PARAM,
  getActionCenterItemPath,
  getActionCenterPath
} from './paths';

describe('action center notification paths', () => {
  const actionItemId = '11111111-2222-3333-4444-555555555555';

  it('builds admin action center item path with query param', () => {
    expect(getActionCenterPath('ADMIN')).toBe('/admin/action-center');
    expect(getActionCenterItemPath(actionItemId, 'ADMIN')).toBe(
      `/admin/action-center?${ACTION_ITEM_QUERY_PARAM}=${actionItemId}`
    );
  });

  it('builds dsp action center item path with query param', () => {
    expect(getActionCenterPath('DSP')).toBe('/dsp/action-center');
    expect(getActionCenterItemPath(actionItemId, 'DSP')).toBe(
      `/dsp/action-center?${ACTION_ITEM_QUERY_PARAM}=${actionItemId}`
    );
  });
});
