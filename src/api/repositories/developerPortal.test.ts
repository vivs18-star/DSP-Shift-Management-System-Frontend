import { describe, expect, it, vi } from 'vitest';

import type { AxiosInstance } from 'axios';

vi.mock('@/db/secureDataBase', () => ({
  secureDB: { encrypt: vi.fn(), decrypt: vi.fn() }
}));

const { DeveloperPortalRepository } = await import('./developerPortal');

const fakeHttp = () => {
  const ok = (data: unknown) => Promise.resolve({ data: { data, message: 'ok' } });
  return {
    get: vi.fn(() => ok([])),
    post: vi.fn(() => ok({})),
    patch: vi.fn(() => ok({}))
  };
};

describe('DeveloperPortalRepository', () => {
  it('calls the developer-portal auth routes with the API field names', async () => {
    const http = fakeHttp();
    const repo = new DeveloperPortalRepository(http as unknown as AxiosInstance);

    await repo.login({ email: 'dev@example.com', password: 'secret' });
    await repo.register({
      email: 'dev@example.com',
      password: 'Secret-password1!',
      orgId: '11111111-1111-1111-1111-111111111111'
    });
    await repo.me();

    expect(http.post).toHaveBeenCalledWith('/auth/login', {
      email: 'dev@example.com',
      password: 'secret'
    });
    expect(http.post).toHaveBeenCalledWith('/auth/register', {
      email: 'dev@example.com',
      password: 'Secret-password1!',
      orgId: '11111111-1111-1111-1111-111111111111'
    });
    expect(http.get).toHaveBeenCalledWith('/auth/me');
  });

  it('calls the Altis admin user routes', async () => {
    const http = fakeHttp();
    const repo = new DeveloperPortalRepository(http as unknown as AxiosInstance);

    await repo.adminListUsers({ status: 'PENDING_APPROVAL' });
    await repo.adminListUsers();
    await repo.adminSetUserStatus('user-1', 'ENABLED');
    await repo.adminSetUserRole('user-1', 'TENANT_DEVELOPER_ADMIN');

    expect(http.get).toHaveBeenCalledWith('/admin/users', {
      params: { status: 'PENDING_APPROVAL' }
    });
    expect(http.get).toHaveBeenCalledWith('/admin/users', { params: {} });
    expect(http.patch).toHaveBeenCalledWith('/admin/users/user-1/status', {
      status: 'ENABLED'
    });
    expect(http.patch).toHaveBeenCalledWith('/admin/users/user-1/role', {
      role: 'TENANT_DEVELOPER_ADMIN'
    });
  });
});
