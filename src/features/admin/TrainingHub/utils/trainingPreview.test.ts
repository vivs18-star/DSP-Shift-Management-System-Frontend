import { describe, expect, it } from 'vitest';

import {
  buildTrainingPreviewItem,
  buildTrainingPreviewMedia,
  trainingPreviewCtaKey
} from './trainingPreview';

import type { TrainingMediaDTO } from '@api/types/trainingHub.dto';

const saved: TrainingMediaDTO = {
  url: 'https://cdn.example.com/signed.mp4',
  captionsUrl: 'https://cdn.example.com/captions.vtt',
  downloadUrl: null,
  mimeType: 'video/mp4',
  filename: 'signed.mp4',
  allowDownload: false,
  externalUrl: null,
  expiresAt: '2026-11-14T00:00:00.000Z'
};

describe('buildTrainingPreviewMedia', () => {
  it('uses the saved signed asset when nothing new was picked', () => {
    const media = buildTrainingPreviewMedia({
      savedMedia: saved,
      savedHasAsset: true,
      externalUrl: 'https://example.com/other.mp4',
      allowDownload: true
    });
    expect(media?.url).toBe(saved.url);
    expect(media?.mimeType).toBe('video/mp4');
    expect(media?.downloadUrl).toBe(saved.url);
    expect(media?.captionsUrl).toBe(saved.captionsUrl);
  });

  it('prefers a newly picked file over the saved asset', () => {
    const file = new File(['x'], 'new.webm', { type: 'video/webm' });
    const media = buildTrainingPreviewMedia({
      savedMedia: saved,
      savedHasAsset: true,
      pendingAsset: { file, url: 'blob:new' },
      externalUrl: null,
      allowDownload: false
    });
    expect(media?.url).toBe('blob:new');
    expect(media?.mimeType).toBe('video/webm');
    expect(media?.filename).toBe('new.webm');
    expect(media?.downloadUrl).toBeNull();
  });

  it('falls back to the unsaved external URL and ignores a stale saved one', () => {
    const media = buildTrainingPreviewMedia({
      savedMedia: { ...saved, url: 'https://old.example.com', captionsUrl: null },
      savedHasAsset: false,
      externalUrl: 'https://new.example.com/doc.pdf',
      allowDownload: false
    });
    expect(media?.url).toBe('https://new.example.com/doc.pdf');
    expect(media?.mimeType).toBeNull();
  });

  it('returns null when there is no media at all', () => {
    expect(
      buildTrainingPreviewMedia({
        savedHasAsset: false,
        externalUrl: null,
        allowDownload: false
      })
    ).toBeNull();
  });
});

describe('buildTrainingPreviewItem', () => {
  it('overlays unsaved form values and keeps the record status', () => {
    const item = buildTrainingPreviewItem(
      {
        contentType: 'VIDEO',
        category: 'SCHEDULING',
        title: 'Edited title',
        shortDescription: 'Edited',
        ownerName: 'Ops',
        audienceRoles: ['DSP'],
        durationSeconds: 120
      },
      null,
      saved,
      '2026-11-14T00:00:00.000Z'
    );
    expect(item.title).toBe('Edited title');
    expect(item.status).toBe('DRAFT');
    expect(item.mediaUrl).toBe(saved.url);
    expect(item.contentUpdatedAt).toBe('2026-11-14T00:00:00.000Z');
  });

  it('maps content types to learner CTA keys', () => {
    expect(trainingPreviewCtaKey('VIDEO')).toBe('actions.watch');
    expect(trainingPreviewCtaKey('SELF_GUIDED')).toBe('actions.start');
    expect(trainingPreviewCtaKey('SOP_GUIDE')).toBe('actions.open');
  });
});
