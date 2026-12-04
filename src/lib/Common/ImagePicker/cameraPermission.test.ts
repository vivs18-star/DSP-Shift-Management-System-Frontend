import { describe, expect, it, vi } from 'vitest';

import {
  isCameraPermissionDeniedError,
  isCameraUnavailableError,
  queryCameraPermissionState,
  requestCameraStream
} from './cameraPermission';

describe('queryCameraPermissionState', () => {
  it('returns unknown when Permissions API is unavailable', async () => {
    await expect(queryCameraPermissionState(undefined)).resolves.toBe(
      'unknown'
    );
  });

  it('returns denied when the Permissions API reports denied', async () => {
    const query = vi.fn().mockResolvedValue({ state: 'denied' });
    await expect(queryCameraPermissionState({ query })).resolves.toBe('denied');
  });

  it('returns unknown when the Permissions API rejects', async () => {
    const query = vi.fn().mockRejectedValue(new Error('unsupported'));
    await expect(queryCameraPermissionState({ query })).resolves.toBe(
      'unknown'
    );
  });
});

describe('requestCameraStream', () => {
  it('requests camera immediately with ideal rear-facing mode', async () => {
    const stream = { id: 'stream' } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);

    await expect(requestCameraStream({ getUserMedia })).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
  });

  it('falls back to any camera when environment-facing fails without denial', async () => {
    const stream = { id: 'stream' } as unknown as MediaStream;
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(
        new DOMException('No rear camera', 'OverconstrainedError')
      )
      .mockResolvedValueOnce(stream);

    await expect(requestCameraStream({ getUserMedia })).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenNthCalledWith(2, {
      video: true,
      audio: false
    });
  });

  it('does not retry when permission is denied', async () => {
    const denied = new DOMException('Permission denied', 'NotAllowedError');
    const getUserMedia = vi.fn().mockRejectedValue(denied);

    await expect(requestCameraStream({ getUserMedia })).rejects.toBe(denied);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });
});

describe('camera error helpers', () => {
  it('detects permission-denied errors', () => {
    expect(
      isCameraPermissionDeniedError(
        new DOMException('denied', 'NotAllowedError')
      )
    ).toBe(true);
    expect(
      isCameraUnavailableError(new DOMException('missing', 'NotFoundError'))
    ).toBe(true);
  });
});
