// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  markViewed: vi.fn(),
  getUploadedVideoBlob: vi.fn(),
  getAdminPreviewVideoBlob: vi.fn(),
  showToast: vi.fn()
}));

vi.mock('@api/release-updates', () => ({
  useMarkReleaseUpdateViewed: () => ({ mutate: mocks.markViewed })
}));

vi.mock('@api/repositories/release-update', () => ({
  releaseUpdateRepository: {
    getUploadedVideoBlob: mocks.getUploadedVideoBlob,
    getAdminPreviewVideoBlob: mocks.getAdminPreviewVideoBlob
  }
}));

vi.mock('@/helper', () => ({ showToast: mocks.showToast }));

import { useReleaseVideoPlayer } from './useReleaseVideoPlayer';

import type { ReleaseUpdateDTO } from '@api/types/release-update.dto';

const makeUpdate = (
  overrides: Partial<ReleaseUpdateDTO> = {}
): ReleaseUpdateDTO => ({
  id: 'update-1',
  releaseId: 'release-1',
  featureKey: 'feature',
  title: 'Feature',
  summary: 'Summary',
  category: 'New Feature',
  module: null,
  videoUrl: null,
  hasVideo: true,
  videoUploaded: true,
  docsUrl: null,
  sortOrder: 0,
  viewed: false,
  watched: false,
  ...overrides
});

beforeEach(() => {
  mocks.getUploadedVideoBlob.mockResolvedValue(new Blob(['learner']));
  mocks.getAdminPreviewVideoBlob.mockResolvedValue(new Blob(['admin']));
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:preview')
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn()
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useReleaseVideoPlayer', () => {
  it('marks the update watched for learners', async () => {
    const { result } = renderHook(() => useReleaseVideoPlayer());

    await act(async () => {
      await result.current.playVideo(makeUpdate());
    });

    expect(mocks.getUploadedVideoBlob).toHaveBeenCalledWith('update-1');
    expect(mocks.markViewed).toHaveBeenCalledTimes(1);
    expect(result.current.activeVideoSrc).toBe('blob:preview');
  });

  it('never writes a read receipt in preview and streams from the admin path', async () => {
    const { result } = renderHook(() =>
      useReleaseVideoPlayer({ preview: true })
    );

    await act(async () => {
      await result.current.playVideo(makeUpdate());
    });

    expect(mocks.getAdminPreviewVideoBlob).toHaveBeenCalledWith('update-1');
    expect(mocks.getUploadedVideoBlob).not.toHaveBeenCalled();
    expect(mocks.markViewed).not.toHaveBeenCalled();
    expect(result.current.activeVideo?.id).toBe('update-1');
    expect(result.current.activeVideoSrc).toBe('blob:preview');
  });

  it('plays an unsaved picked file locally in preview without any request', async () => {
    const file = new File(['local'], 'walkthrough.mp4', { type: 'video/mp4' });
    const { result } = renderHook(() =>
      useReleaseVideoPlayer({
        preview: true,
        getPreviewFile: (id) => (id === 'preview-new' ? file : undefined)
      })
    );

    await act(async () => {
      await result.current.playVideo(makeUpdate({ id: 'preview-new' }));
    });

    expect(URL.createObjectURL).toHaveBeenCalledWith(file);
    expect(mocks.getAdminPreviewVideoBlob).not.toHaveBeenCalled();
    expect(mocks.getUploadedVideoBlob).not.toHaveBeenCalled();
    expect(mocks.markViewed).not.toHaveBeenCalled();
    expect(result.current.isVideoLoading).toBe(false);
  });

  it('plays embed URLs in preview without marking viewed', async () => {
    const { result } = renderHook(() =>
      useReleaseVideoPlayer({ preview: true })
    );

    await act(async () => {
      await result.current.playVideo(
        makeUpdate({
          videoUploaded: false,
          videoUrl: 'https://www.youtube.com/embed/abc123'
        })
      );
    });

    expect(result.current.embed?.provider).toBe('youtube');
    expect(mocks.markViewed).not.toHaveBeenCalled();
  });
});
