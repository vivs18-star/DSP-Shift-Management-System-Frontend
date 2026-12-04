import { USER_ROLE } from '@api/types/user.dto';
import { describe, expect, it, vi } from 'vitest';

import { resolveTrainingHubAliasPath } from './trainingHubAliasRoute';

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    TRAINING_HUB: { path: '/training' },
    TRAINING_HUB_VIDEO: {
      path: '/training/videos/:id',
      navigatePath: (id: string) => `/training/videos/${id}`
    },
    TRAINING_HUB_RESOURCE: {
      path: '/training/resources/:id',
      navigatePath: (id: string) => `/training/resources/${id}`
    },
    ADMIN_TRAINING_HUB: { path: '/admin/training-hub' }
  }
}));

const VIDEO_ID = 'd108cc14-e867-4a84-856a-1950532f806f';

describe('resolveTrainingHubAliasPath (#1047)', () => {
  it('sends a DSP to the learner Training Hub, video and resource pages', () => {
    expect(resolveTrainingHubAliasPath(USER_ROLE.DSP)).toBe('/training');
    expect(resolveTrainingHubAliasPath('dsp', 'video', VIDEO_ID)).toBe(
      `/training/videos/${VIDEO_ID}`
    );
    expect(resolveTrainingHubAliasPath(USER_ROLE.DSP, 'resource', 'r1')).toBe(
      '/training/resources/r1'
    );
  });

  it('treats a blank id as the hub', () => {
    expect(resolveTrainingHubAliasPath(USER_ROLE.DSP, 'video', '  ')).toBe(
      '/training'
    );
  });

  it('sends admin portal roles to the admin Training Hub', () => {
    for (const role of [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN, 'CUSTOM_ROLE']) {
      expect(resolveTrainingHubAliasPath(role, 'video', VIDEO_ID), role).toBe(
        '/admin/training-hub'
      );
    }
  });

  it('sends other roles to the learner hub, where the route guard applies', () => {
    expect(resolveTrainingHubAliasPath(USER_ROLE.CARE_COORDINATOR)).toBe(
      '/training'
    );
    expect(resolveTrainingHubAliasPath(USER_ROLE.FAMILY)).toBe('/training');
    expect(resolveTrainingHubAliasPath(undefined)).toBe('/training');
  });
});
