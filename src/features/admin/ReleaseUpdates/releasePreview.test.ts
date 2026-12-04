import { describe, expect, it } from 'vitest';

import { buildReleasePreview } from './releasePreview';

describe('buildReleasePreview', () => {
  it('maps unsaved form values to the learner release shape', () => {
    const file = new File(['x'], 'demo.mp4', { type: 'video/mp4' });
    const { release, filesById } = buildReleasePreview(
      {
        version: '1.2.0',
        title: '',
        releasedAt: '2026-11-14',
        updates: [
          {
            id: 'saved-1',
            title: 'Saved',
            summary: 'Body',
            category: 'Bug Fix',
            module: ' Billing ',
            videoSource: 'upload',
            docsUrl: ''
          },
          {
            title: 'New one',
            summary: 'Body',
            category: 'New Feature',
            videoSource: 'upload'
          },
          {
            title: 'Embed',
            summary: 'Body',
            category: 'Enhancement',
            videoSource: 'embed',
            embedCode:
              '<iframe src="https://www.youtube.com/watch?v=abc123"></iframe>'
          },
          {
            title: '',
            summary: '',
            category: 'New Feature',
            videoSource: 'none'
          }
        ]
      },
      [
        { fieldKey: 'f1', hasExistingUpload: true },
        { fieldKey: 'f2', hasExistingUpload: false, selectedVideo: file },
        { fieldKey: 'f3', hasExistingUpload: false },
        { fieldKey: 'f4', hasExistingUpload: false }
      ],
      'release-1'
    );

    expect(release.id).toBe('release-1');
    expect(release.version).toBe('1.2.0');
    expect(release.title).toBeNull();

    const [saved, fresh, embed, empty] = release.updates;
    expect(saved).toMatchObject({
      id: 'saved-1',
      module: 'Billing',
      videoUploaded: true,
      hasVideo: true,
      viewed: false
    });
    expect(fresh.id).toBe('preview-f2');
    expect(fresh.videoUploaded).toBe(true);
    expect(filesById['preview-f2']).toBe(file);
    expect(embed.videoUrl).toBe('https://www.youtube.com/embed/abc123');
    expect(embed.hasVideo).toBe(true);
    expect(empty.title).toBe('Untitled update');
    expect(empty.hasVideo).toBe(false);
  });

  it('drops an upload that was removed and not replaced', () => {
    const { release } = buildReleasePreview(
      {
        version: '1.0.0',
        updates: [
          { id: 'u1', title: 'A', summary: 'B', videoSource: 'upload' }
        ]
      },
      [{ fieldKey: 'f1', hasExistingUpload: false }]
    );
    expect(release.updates[0].hasVideo).toBe(false);
    expect(release.id).toBe('preview-release');
  });
});
