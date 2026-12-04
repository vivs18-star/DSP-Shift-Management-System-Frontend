import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn()
}));

vi.mock('@api/BaseApiClient', () => ({
  BaseApiClient: class {
    get = http.get;
    post = http.post;
  }
}));

import { releaseUpdateRepository } from '@api/repositories/release-update';
import { trainingHubRepository } from '@api/repositories/trainingHub';

describe('admin preview read paths', () => {
  beforeEach(() => {
    http.get.mockReset();
    http.post.mockReset();
    http.get.mockResolvedValue({ data: { data: { url: 'x' }, message: 'ok' } });
  });

  it('reads training preview media from GET /training-hub/:id/preview-media', async () => {
    await expect(
      trainingHubRepository.getPreviewMedia('content-1')
    ).resolves.toEqual({ data: { url: 'x' }, message: 'ok' });
    expect(http.get).toHaveBeenCalledWith(
      '/training-hub/content-1/preview-media'
    );
    expect(http.post).not.toHaveBeenCalled();
  });

  it('streams release preview video from the admin path as a blob', async () => {
    await releaseUpdateRepository.getAdminPreviewVideoBlob('update-1');
    expect(http.get).toHaveBeenCalledWith(
      '/release-updates/admin/updates/update-1/video',
      { responseType: 'blob' }
    );
    expect(http.post).not.toHaveBeenCalled();
  });
});
