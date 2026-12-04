import { describe, expect, it } from 'vitest';

import {
  ReleaseUpdateSchema,
  toReleaseFeatureSlug
} from './releaseUpdateSchema';

const validRelease = {
  version: '1.2.0',
  title: 'September release',
  releasedAt: '2026-09-08',
  targetAllUsers: true,
  roleIds: [],
  updates: [
    {
      title: 'Faster scheduling',
      summary: 'Scheduling now opens more quickly.',
      category: 'Enhancement',
      module: 'Scheduling',
      videoSource: 'none' as const,
      videoUrl: '',
      embedCode: '',
      docsUrl: ''
    }
  ]
};

describe('ReleaseUpdateSchema', () => {
  it('requires at least one nested update', async () => {
    await expect(
      ReleaseUpdateSchema.validate({ ...validRelease, updates: [] })
    ).rejects.toThrow('Add at least one update');
  });

  it('rejects slug-equivalent update titles', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          validRelease.updates[0],
          {
            ...validRelease.updates[0],
            title: '  Faster---Scheduling! '
          }
        ]
      })
    ).rejects.toMatchObject({
      path: 'updates[1].title',
      message: 'Use a unique update title'
    });
  });

  it('requires at least one role when targeting specific roles', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        targetAllUsers: false,
        roleIds: []
      })
    ).rejects.toThrow('Select at least one role');
  });

  it('requires a public URL when video source is url', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          {
            ...validRelease.updates[0],
            videoSource: 'url',
            videoUrl: ''
          }
        ]
      })
    ).rejects.toThrow('Public video URL is required');
  });

  it('accepts trusted video iframe code when source is embed', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          {
            ...validRelease.updates[0],
            videoSource: 'embed',
            embedCode:
              '<iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ"></iframe>'
          }
        ]
      })
    ).resolves.toBeTruthy();
  });

  it('rejects arbitrary iframe sources when source is embed', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          {
            ...validRelease.updates[0],
            videoSource: 'embed',
            embedCode: '<iframe src="https://untrusted.example/video"></iframe>'
          }
        ]
      })
    ).rejects.toThrow('Enter a trusted embed URL or iframe code');
  });

  it('ignores leftover embed code when video source is none', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          {
            ...validRelease.updates[0],
            videoSource: 'none',
            embedCode: '<iframe src="https://untrusted.example/video"></iframe>'
          }
        ]
      })
    ).resolves.toBeTruthy();
  });

  it('allows upload source without url or embed fields', async () => {
    await expect(
      ReleaseUpdateSchema.validate({
        ...validRelease,
        updates: [
          {
            ...validRelease.updates[0],
            videoSource: 'upload',
            videoUrl: '',
            embedCode: ''
          }
        ]
      })
    ).resolves.toBeTruthy();
  });
});

describe('toReleaseFeatureSlug', () => {
  it('normalizes case, accents, punctuation, and whitespace', () => {
    expect(toReleaseFeatureSlug('  Résumé: Builder  ')).toBe('resume-builder');
  });
});
