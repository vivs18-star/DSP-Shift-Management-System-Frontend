import { describe, expect, it } from 'vitest';

import { getTemplateAudienceLabel } from './templateAudienceLabel';

describe('getTemplateAudienceLabel', () => {
  const roles = new Map<string, string>([['role-1', 'DSP']]);

  it('labels emergency plan templates as org catalog', () => {
    expect(
      getTemplateAudienceLabel(
        {
          templateType: 'EMERGENCY_PLAN',
          targetAudience: 'INDIVIDUAL_USER',
          userRoles: [],
          targetEntityIds: ['client-a']
        },
        roles
      )
    ).toBe('Org catalog (assign on plan)');
  });

  it('keeps care plan specific clients label', () => {
    expect(
      getTemplateAudienceLabel(
        {
          templateType: 'CARE_PLAN',
          targetAudience: 'INDIVIDUAL_USER',
          userRoles: [],
          targetEntityIds: ['a', 'b']
        },
        roles
      )
    ).toBe('2 clients');
  });
});
