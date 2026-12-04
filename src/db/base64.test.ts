import { describe, expect, it } from 'vitest';

import { b64ToBuf, bufToB64 } from './base64';

describe('base64 helpers (#1122)', () => {
  it('round-trips bytes, including inputs larger than one chunk', () => {
    const bytes = new Uint8Array(100_000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + 7) % 256;

    const encoded = bufToB64(bytes);
    expect(new Uint8Array(b64ToBuf(encoded))).toEqual(bytes);
  });

  it('matches the standard base64 encoding', () => {
    const text = 'UnityDSP shift sync';
    const bytes = new TextEncoder().encode(text);
    expect(bufToB64(bytes)).toBe(btoa(text));
    expect(new TextDecoder().decode(b64ToBuf(btoa(text)))).toBe(text);
  });

  it('handles empty input', () => {
    expect(bufToB64(new Uint8Array(0))).toBe('');
    expect(b64ToBuf('').byteLength).toBe(0);
  });
});
