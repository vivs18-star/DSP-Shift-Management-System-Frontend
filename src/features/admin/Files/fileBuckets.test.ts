import { describe, expect, it } from 'vitest';

import { fileScopeFromRecord, keepFileSearchOnOpen } from './fileBuckets';

describe('file bucket navigation', () => {
  it('keeps the file search when the match is a filename', () => {
    expect(keepFileSearchOnOpen('file')).toBe(true);
    expect(keepFileSearchOnOpen('both')).toBe(true);
    expect(keepFileSearchOnOpen('name')).toBe(false);
    expect(keepFileSearchOnOpen(null)).toBe(false);
  });

  it('scopes system buckets by the record name, including the unnamed organization bucket', () => {
    expect(
      fileScopeFromRecord({
        relatedEntityType: 'SYSTEM',
        relatedEntityId: 'org-1',
        systemRecordName: ''
      })
    ).toEqual({
      relatedEntityType: 'SYSTEM',
      relatedEntityId: 'org-1',
      systemRecordName: ''
    });

    expect(
      fileScopeFromRecord({
        relatedEntityType: 'DSP',
        relatedEntityId: 'dsp-4',
        systemRecordName: null
      })
    ).toEqual({
      relatedEntityType: 'DSP',
      relatedEntityId: 'dsp-4'
    });
  });
});
