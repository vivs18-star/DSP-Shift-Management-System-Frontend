import type { PreferredLanguage } from '@/constants/preferredLanguage';

export const CLOUD_SPEECH_ENCODING = 'WEBM_OPUS' as const;
export const CLOUD_SPEECH_SAMPLE_RATE = 48000;
/** Hard cap so a long utterance still reaches Google if silence is never detected. */
export const CLOUD_SPEECH_CHUNK_MS = 10000;
/** Do not cut a clip until at least this much audio is captured. */
export const CLOUD_SPEECH_MIN_CHUNK_MS = 2500;
/** Wait this long after speech before sending the clip as one utterance. */
export const CLOUD_SPEECH_SILENCE_MS = 1100;
export const CLOUD_SPEECH_SPEECH_RMS = 0.025;
export const CLOUD_SPEECH_FLUSH_POLL_MS = 100;
export const CLOUD_SPEECH_MAX_QUEUED_CHUNKS = 8;

export const CLOUD_SPEECH_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true
};

export function speechLanguageFromPreferred(
  language: PreferredLanguage
): string {
  const speechLocales: Record<PreferredLanguage, string> = {
    en: 'en-US',
    es: 'es-US',
    ru: 'ru-RU'
  };
  return speechLocales[language];
}

export function pickMediaRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;

  if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
    return 'audio/webm;codecs=opus';
  }

  if (MediaRecorder.isTypeSupported('audio/webm')) {
    return 'audio/webm';
  }

  return undefined;
}

export function canUseCloudSpeechCapture(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(pickMediaRecorderMimeType())
  );
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
