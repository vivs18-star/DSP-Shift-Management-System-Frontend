import { describe, expect, it } from 'vitest';

import {
  decodeSessionTokenClaims,
  getUserPatchFromToken
} from './sessionUserFromToken';

const USER_ID = '7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8';

const base64Url = (value: string) =>
  btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const makeToken = (payload: Record<string, unknown>) =>
  `${base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64Url(
    JSON.stringify(payload)
  )}.signature`;

const dspToken = makeToken({
  id: USER_ID,
  email: 'dsp@example.com',
  role: 'DSP',
  role_id: 'role-dsp',
  org_id: 'org-1'
});

const emptyUser = { id: '', email: '', role: null };

describe('decodeSessionTokenClaims', () => {
  it('reads the id, email and role the API signs into the token', () => {
    expect(decodeSessionTokenClaims(dspToken)).toEqual({
      id: USER_ID,
      email: 'dsp@example.com',
      roleSlug: 'DSP',
      roleId: 'role-dsp'
    });
  });

  it('returns null for missing or malformed tokens', () => {
    expect(decodeSessionTokenClaims(null)).toBeNull();
    expect(decodeSessionTokenClaims('not-a-jwt')).toBeNull();
    expect(decodeSessionTokenClaims('a.%%%.c')).toBeNull();
  });
});

describe('getUserPatchFromToken', () => {
  it('restores a lost id and role so role-gated routes stop falling to /no-access', () => {
    expect(getUserPatchFromToken(dspToken, emptyUser)).toEqual({
      id: USER_ID,
      email: 'dsp@example.com',
      role: { id: 'role-dsp', name: '', slug: 'DSP' }
    });
  });

  it('fills only the role when the id is still there', () => {
    expect(
      getUserPatchFromToken(dspToken, {
        id: USER_ID,
        email: 'dsp@example.com',
        role: null
      })
    ).toEqual({ role: { id: 'role-dsp', name: '', slug: 'DSP' } });
  });

  it('changes nothing when the user is complete', () => {
    expect(
      getUserPatchFromToken(dspToken, {
        id: USER_ID,
        email: 'dsp@example.com',
        role: { id: 'role-dsp', name: 'DSP', slug: 'DSP' }
      })
    ).toBeNull();
  });

  it('ignores a token that belongs to another user', () => {
    expect(
      getUserPatchFromToken(dspToken, {
        id: 'someone-else',
        email: '',
        role: null
      })
    ).toBeNull();
  });

  it('ignores unreadable tokens', () => {
    expect(getUserPatchFromToken('garbage', emptyUser)).toBeNull();
  });
});
