import { describe, expect, it } from 'vitest';

import {
  EXTERNAL_URL_MAX_LENGTH,
  isValidTrainingExternalUrl
} from './externalUrl';

describe('isValidTrainingExternalUrl', () => {
  it('accepts empty values (field is optional)', () => {
    expect(isValidTrainingExternalUrl('')).toBe(true);
    expect(isValidTrainingExternalUrl('   ')).toBe(true);
  });

  it('accepts https URLs', () => {
    expect(isValidTrainingExternalUrl('https://example.com/video.mp4')).toBe(
      true
    );
    expect(isValidTrainingExternalUrl('  https://cdn.example.org/a ')).toBe(
      true
    );
  });

  it('rejects non-https or malformed URLs', () => {
    expect(isValidTrainingExternalUrl('http://example.com')).toBe(false);
    expect(isValidTrainingExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isValidTrainingExternalUrl('example.com')).toBe(false);
    expect(isValidTrainingExternalUrl('https://')).toBe(false);
    expect(isValidTrainingExternalUrl('https://exa mple.com')).toBe(false);
  });

  it('rejects URLs longer than the API limit', () => {
    const long = `https://example.com/${'a'.repeat(EXTERNAL_URL_MAX_LENGTH)}`;
    expect(isValidTrainingExternalUrl(long)).toBe(false);
  });
});
