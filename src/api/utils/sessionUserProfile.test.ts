import { describe, expect, it } from 'vitest';

import {
  getHeaderIdentity,
  getProfileDisplayName,
  getProfileInitials,
  needsSessionUserHydration,
  sessionRoleFromAccessToken,
  sessionUserFromProfile,
  sessionUserIdFromAccessToken
} from './sessionUserProfile';

import type { SelfProfileDTO } from '@api/types/user.dto';

const role = { id: 'r1', name: 'Admin', slug: 'ADMIN' };

describe('needsSessionUserHydration', () => {
  it('asks for the profile when the persisted user lost its name or role', () => {
    expect(needsSessionUserHydration(null)).toBe(true);
    expect(
      needsSessionUserHydration({
        id: '',
        firstName: '',
        lastName: '',
        role: null
      })
    ).toBe(true);
    expect(
      needsSessionUserHydration({
        id: 'u1',
        firstName: 'Qa',
        lastName: 'User',
        role: null
      })
    ).toBe(true);
    expect(
      needsSessionUserHydration({
        id: 'u1',
        firstName: '',
        lastName: '',
        role
      })
    ).toBe(true);
  });

  it('leaves a complete session alone', () => {
    expect(
      needsSessionUserHydration({
        id: 'u1',
        firstName: 'Qa',
        lastName: 'User',
        role
      })
    ).toBe(false);
  });
});

describe('sessionUserFromProfile', () => {
  it('maps name, email and role from GET /user/me', () => {
    const profile = {
      id: 'u1',
      firstName: 'Qa',
      lastName: 'User',
      email: 'qa@example.com',
      role,
      createdAt: '',
      updatedAt: '',
      preferredLanguage: 'es'
    } as SelfProfileDTO;
    expect(sessionUserFromProfile(profile)).toEqual({
      id: 'u1',
      firstName: 'Qa',
      lastName: 'User',
      email: 'qa@example.com',
      role,
      preferredLanguage: 'es'
    });
  });
});

describe('role from the access token', () => {
  const tokenFor = (payload: Record<string, unknown>) => {
    const encode = (value: object) =>
      btoa(JSON.stringify(value))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`;
  };

  it('reads the DSP role the API signed into the token', () => {
    const token = tokenFor({ id: 'u1', role: 'DSP', role_id: 'role-dsp' });
    expect(sessionRoleFromAccessToken(token)).toEqual({
      id: 'role-dsp',
      name: 'DSP',
      slug: 'DSP'
    });
    expect(sessionUserIdFromAccessToken(token)).toBe('u1');
  });

  it('decodes base64url payloads (- and _ instead of + and /)', () => {
    const token = tokenFor({ id: 'u2', role: 'CARE_COORDINATOR', x: '??>>' });
    expect(sessionRoleFromAccessToken(token)?.slug).toBe('CARE_COORDINATOR');
    expect(sessionRoleFromAccessToken(token)?.name).toBe('Care Coordinator');
  });

  it('returns nothing for a missing, malformed or role-less token', () => {
    expect(sessionRoleFromAccessToken(null)).toBeNull();
    expect(sessionRoleFromAccessToken('not-a-jwt')).toBeNull();
    expect(sessionRoleFromAccessToken(tokenFor({ id: 'u1' }))).toBeNull();
    expect(sessionUserIdFromAccessToken('a.b.c')).toBeNull();
  });
});

describe('getHeaderIdentity (header user menu, e.g. on /no-access)', () => {
  const tokenFor = (payload: Record<string, unknown>) => {
    const encode = (value: object) =>
      btoa(JSON.stringify(value))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`;
  };
  const token = tokenFor({
    id: 'u1',
    email: 'qa@example.com',
    role: 'CARE_COORDINATOR',
    role_id: 'role-cc'
  });

  it('shows the stored name, initials and role', () => {
    expect(
      getHeaderIdentity({
        id: 'u1',
        firstName: 'Qa',
        lastName: 'User',
        email: 'qa@example.com',
        role: { id: 'r1', name: 'Admin', slug: 'ADMIN' },
        token
      })
    ).toEqual({ name: 'Qa User', initials: 'QU', role: 'Admin' });
  });

  it('falls back to the token claims when the profile never loaded', () => {
    expect(
      getHeaderIdentity({
        id: '',
        firstName: '',
        lastName: '',
        email: '',
        role: null,
        token
      })
    ).toEqual({
      name: 'qa@example.com',
      initials: 'Q',
      role: 'Care Coordinator'
    });
  });

  it('labels a role that only kept its slug', () => {
    expect(
      getHeaderIdentity({
        id: 'u1',
        firstName: 'Qa',
        lastName: 'User',
        role: { id: 'r', name: '', slug: 'DSP' },
        token
      }).role
    ).toBe('DSP');
  });

  it("never shows another account's claims", () => {
    expect(
      getHeaderIdentity({
        id: 'someone-else',
        firstName: '',
        lastName: '',
        email: '',
        role: null,
        token
      })
    ).toEqual({ name: '', initials: '', role: '' });
  });

  it('returns empty values when nothing is known', () => {
    expect(getHeaderIdentity(null)).toEqual({
      name: '',
      initials: '',
      role: ''
    });
  });
});

describe('header identity fallbacks', () => {
  it('uses the full name and its initials', () => {
    const user = { firstName: 'qa', lastName: 'user', email: 'qa@x.com' };
    expect(getProfileDisplayName(user)).toBe('qa user');
    expect(getProfileInitials(user)).toBe('QU');
  });

  it('falls back to the email instead of a blank name and empty avatar', () => {
    const user = { firstName: '', lastName: '', email: 'qa@x.com' };
    expect(getProfileDisplayName(user)).toBe('qa@x.com');
    expect(getProfileInitials(user)).toBe('Q');
  });

  it('returns empty strings when nothing is known', () => {
    expect(getProfileDisplayName(null)).toBe('');
    expect(getProfileInitials(null)).toBe('');
  });
});
