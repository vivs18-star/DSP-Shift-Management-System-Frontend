/**
 * Base64 helpers for the encrypted IndexedDB store.
 *
 * Chunked (#1122): the previous versions built the string one byte at a time
 * (and decoded through a per-character `Uint8Array.from` callback). They run
 * synchronously over every encrypted visit, images included, during the first
 * sync on `/dsp/main`, so they held the main thread long enough for the
 * dashboard's own requests and loading caps to stall behind them: the header
 * pill and Clock In stayed on "Loading shift" and the announcements on
 * skeleton tiles.
 */
const CHUNK_BYTES = 0x8000;

export function bufToB64(buf: ArrayBuffer | Uint8Array): string {
  const array = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const parts: string[] = [];
  for (let i = 0; i < array.byteLength; i += CHUNK_BYTES) {
    parts.push(String.fromCharCode(...array.subarray(i, i + CHUNK_BYTES)));
  }
  return btoa(parts.join(''));
}

export function b64ToBuf(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
