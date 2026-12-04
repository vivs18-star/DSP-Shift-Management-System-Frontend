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

import { developerApplicationsRepository } from '@api/repositories/developerApplications';

describe('developerApplicationsRepository', () => {
  beforeEach(() => {
    http.get.mockReset();
    http.post.mockReset();
    http.get.mockResolvedValue({ data: { data: [], message: 'ok' } });
    http.post.mockResolvedValue({ data: { data: {}, message: 'ok' } });
  });

  it('lists and reads applications under /developer-applications', async () => {
    await expect(developerApplicationsRepository.list()).resolves.toEqual({
      data: [],
      message: 'ok'
    });
    expect(http.get).toHaveBeenCalledWith('/developer-applications');

    await developerApplicationsRepository.getById('app-1');
    expect(http.get).toHaveBeenLastCalledWith('/developer-applications/app-1');
  });

  it('creates an application with name and description', async () => {
    await developerApplicationsRepository.create({
      name: 'Scheduling integration',
      description: 'Sync shifts'
    });
    expect(http.post).toHaveBeenCalledWith('/developer-applications', {
      name: 'Scheduling integration',
      description: 'Sync shifts'
    });
  });

  it('calls the Sandbox credential issue, rotate and revoke routes', async () => {
    await developerApplicationsRepository.issueSandboxCredential('app-1');
    await developerApplicationsRepository.rotateSandboxCredential('app-1');
    await developerApplicationsRepository.revokeSandboxCredential('app-1');

    expect(http.post.mock.calls.map(([url]) => url)).toEqual([
      '/developer-applications/app-1/credentials/sandbox',
      '/developer-applications/app-1/credentials/sandbox/rotate',
      '/developer-applications/app-1/credentials/sandbox/revoke'
    ]);
  });
});
