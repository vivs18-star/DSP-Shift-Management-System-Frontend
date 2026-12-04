import { USER_ROLE } from '@api/types/user.dto';
import { describe, expect, it, vi } from 'vitest';

import { resolveClientsAliasPath } from './clientsAliasRoute';

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    CLIENTS: { path: '/dsp/my-clients' },
    CLIENT_DETAIL: { path: '/dsp/my-clients/:id' },
    ADMIN_CLIENT_MANAGEMENT: { path: '/admin/client-management' },
    ADMIN_VIEW_CLIENT: {
      path: '/admin/client-management/:clientId/view',
      navigatePath: (id: string) => `/admin/client-management/${id}/view`
    }
  }
}));

const CLIENT_ID = '7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8';

describe('resolveClientsAliasPath', () => {
  it('sends a DSP to My Clients and to the client detail page', () => {
    expect(resolveClientsAliasPath(USER_ROLE.DSP)).toBe('/dsp/my-clients');
    expect(resolveClientsAliasPath('dsp', CLIENT_ID)).toBe(
      `/dsp/my-clients/${CLIENT_ID}`
    );
  });

  it('sends admin portal roles to Client Management and the client view', () => {
    expect(resolveClientsAliasPath(USER_ROLE.ADMIN)).toBe(
      '/admin/client-management'
    );
    expect(resolveClientsAliasPath(USER_ROLE.SUPERADMIN, CLIENT_ID)).toBe(
      `/admin/client-management/${CLIENT_ID}/view`
    );
    expect(resolveClientsAliasPath('CUSTOM_ROLE', CLIENT_ID)).toBe(
      `/admin/client-management/${CLIENT_ID}/view`
    );
  });

  it('treats a blank id as the list', () => {
    expect(resolveClientsAliasPath(USER_ROLE.DSP, '  ')).toBe(
      '/dsp/my-clients'
    );
  });
});
