import { describe, expect, it } from 'vitest';

import { isClientId, unwrapClient } from './clientId';

describe('isClientId', () => {
  it('accepts server UUIDs', () => {
    expect(isClientId('3f1c2a4e-9b7d-4c1e-8a2f-1234567890ab')).toBe(true);
    expect(isClientId('3F1C2A4E-9B7D-4C1E-8A2F-1234567890AB')).toBe(true);
  });

  it('rejects ids that can never be a client', () => {
    expect(isClientId('1')).toBe(false);
    expect(isClientId('')).toBe(false);
    expect(isClientId('abc')).toBe(false);
    expect(isClientId(undefined)).toBe(false);
    expect(isClientId(42)).toBe(false);
  });
});

describe('unwrapClient', () => {
  const client = { id: 'c-1', firstName: 'Isabella' };

  it('reads the client out of the API envelope', () => {
    expect(
      unwrapClient({ success: true, message: 'Success', data: client })
    ).toBe(client);
  });

  it('reads the offline { data } shape and a bare client', () => {
    expect(unwrapClient({ data: client })).toBe(client);
    expect(unwrapClient(client)).toBe(client);
  });

  it('returns null when there is no client', () => {
    expect(unwrapClient(undefined)).toBeNull();
    expect(unwrapClient(null)).toBeNull();
    expect(unwrapClient({ success: true, data: null })).toBeNull();
    expect(unwrapClient({ success: true, data: [] })).toBeNull();
  });
});
