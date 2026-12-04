import { describe, expect, it } from 'vitest';

import {
  FALLBACK_PRIVACY_POLICY_URL,
  resolvePrivacyPolicyUrl
} from './privacyPolicyUrl';

describe('resolvePrivacyPolicyUrl', () => {
  it('uses the API-provided https URL', () => {
    expect(resolvePrivacyPolicyUrl(' https://unitydsp.com/privacy ')).toBe(
      'https://unitydsp.com/privacy'
    );
  });

  it('falls back to the bundled page for missing or unsafe values', () => {
    expect(resolvePrivacyPolicyUrl(undefined)).toBe(
      FALLBACK_PRIVACY_POLICY_URL
    );
    expect(resolvePrivacyPolicyUrl('')).toBe(FALLBACK_PRIVACY_POLICY_URL);
    expect(resolvePrivacyPolicyUrl('javascript:alert(1)')).toBe(
      FALLBACK_PRIVACY_POLICY_URL
    );
  });
});
