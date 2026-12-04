export type CameraPermissionState = 'granted' | 'prompt' | 'denied' | 'unknown';

/**
 * Reads the Permissions API camera state when available. Returns `unknown`
 * when the browser cannot report it (caller should still call getUserMedia).
 */
export async function queryCameraPermissionState(
  permissions: Pick<Permissions, 'query'> | undefined = typeof navigator !==
  'undefined'
    ? navigator.permissions
    : undefined
): Promise<CameraPermissionState> {
  if (!permissions || typeof permissions.query !== 'function') {
    return 'unknown';
  }

  try {
    const status = await permissions.query({
      name: 'camera' as PermissionName
    });
    if (
      status.state === 'granted' ||
      status.state === 'prompt' ||
      status.state === 'denied'
    ) {
      return status.state;
    }
  } catch {
    /* Safari / older browsers may reject camera permission queries. */
  }
  return 'unknown';
}

export function isCameraPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = 'name' in error ? String(error.name) : '';
  return (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'SecurityError'
  );
}

export function isCameraUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = 'name' in error ? String(error.name) : '';
  return name === 'NotFoundError' || name === 'DevicesNotFoundError';
}

/**
 * Request a camera stream. Call this directly from a user gesture so browsers
 * can still show the Allow / Don’t allow prompt when permission is undecided.
 */
export async function requestCameraStream(
  mediaDevices:
    | Pick<MediaDevices, 'getUserMedia'>
    | undefined = typeof navigator !== 'undefined'
    ? navigator.mediaDevices
    : undefined
): Promise<MediaStream> {
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
    throw new DOMException(
      'Camera is not supported in this browser.',
      'NotSupportedError'
    );
  }

  try {
    return await mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
  } catch (firstError) {
    // Desktop / devices without a rear camera: retry with any video device.
    if (isCameraPermissionDeniedError(firstError)) {
      throw firstError;
    }
    return mediaDevices.getUserMedia({ video: true, audio: false });
  }
}
