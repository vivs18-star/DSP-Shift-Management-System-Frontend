import { describe, expect, it } from 'vitest';

import {
  needsSessionRoleHydration,
  sessionUserFromProfile
} from './sessionRoleHydration';

const role = { id: 'role-1', name: 'Admin', slug: 'ADMIN' };

describe('needsSessionRoleHydration', () => {
  it('asks for the role when the signed-in user has none in Redux', () => {
    expect(needsSessionRoleHydration({ role: null })).toBe(true);
    expect(
      needsSessionRoleHydration({ role: { id: '', name: '', slug: '  ' } })
    ).toBe(true);
    expect(needsSessionRoleHydration(undefined)).toBe(true);
  });

  it('does nothing once the role is known', () => {
    expect(needsSessionRoleHydration({ role })).toBe(false);
  });
});

describe('sessionUserFromProfile', () => {
  it('maps the /user/me profile onto the Redux user', () => {
    expect(
      sessionUserFromProfile({
        id: 'user-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        role
      })
    ).toEqual({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      role
    });
  });

  it('returns null for a profile without a role', () => {
    expect(
      sessionUserFromProfile({
        id: 'user-1',
        role: null as unknown as typeof role
      })
    ).toBeNull();
    expect(sessionUserFromProfile(undefined)).toBeNull();
  });
});
