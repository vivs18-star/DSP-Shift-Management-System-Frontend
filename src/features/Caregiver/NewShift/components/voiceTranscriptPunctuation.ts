export const BROWSER_COMMA_PAUSE_MS = 650;
export const BROWSER_SENTENCE_PAUSE_MS = 1100;

const TERMINAL_PUNCTUATION = /[.!?…]["')\]]?$/;

export function ensureTerminalPunctuation(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || TERMINAL_PUNCTUATION.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

export function capitalizeIfNeeded(text: string): string {
  const trimmedStart = text.trimStart();
  if (!trimmedStart) return text;
  const leading = text.slice(0, text.length - trimmedStart.length);
  return `${leading}${trimmedStart.charAt(0).toUpperCase()}${trimmedStart.slice(1)}`;
}

function endsWithTerminalPunctuation(text: string): boolean {
  return TERMINAL_PUNCTUATION.test(text);
}

/** Append Google cloud transcript chunks. Silence-separated clips are sentences. */
export function appendCloudTranscript(existing: string, chunk: string): string {
  const trimmedChunk = ensureTerminalPunctuation(chunk);
  if (!trimmedChunk) return existing;

  const base = existing.trimEnd();
  if (!base) return capitalizeIfNeeded(trimmedChunk);

  const next = endsWithTerminalPunctuation(base)
    ? capitalizeIfNeeded(trimmedChunk)
    : trimmedChunk;
  return `${base} ${next}`;
}

/**
 * Append a newly finalized browser-speech chunk.
 * Short recognizer pauses stay in the same sentence; a longer pause becomes
 * a comma, and a clear stop becomes a period.
 */
export function appendFinalSpeechChunk(
  existing: string,
  chunk: string,
  pauseMs = 0,
  commaPauseMs = BROWSER_COMMA_PAUSE_MS,
  sentencePauseMs = BROWSER_SENTENCE_PAUSE_MS
): string {
  const trimmedChunk = chunk.trim();
  if (!trimmedChunk) return existing;

  const base = existing.trimEnd();
  if (!base) return capitalizeIfNeeded(trimmedChunk);

  if (/^[.!?,;:]/.test(trimmedChunk)) {
    return `${base}${trimmedChunk}`;
  }

  if (endsWithTerminalPunctuation(base)) {
    return `${base} ${capitalizeIfNeeded(trimmedChunk)}`;
  }

  if (pauseMs >= sentencePauseMs) {
    return `${base}. ${capitalizeIfNeeded(trimmedChunk)}`;
  }

  if (pauseMs >= commaPauseMs) {
    return `${base}, ${trimmedChunk}`;
  }

  return `${base} ${trimmedChunk}`;
}

/**
 * Build the live field value from text present when listening started,
 * accumulated finalized speech (joined via appendFinalSpeechChunk),
 * and the current interim hypothesis.
 */
export function composeVoiceFieldValue(
  valueAtListenStart: string,
  punctuatedFinalSpeech: string,
  interimSpeech: string
): string {
  const finals = punctuatedFinalSpeech.trim();
  const interim = interimSpeech.trim();

  let result = appendFinalSpeechChunk(valueAtListenStart, finals);
  if (interim) {
    result = result ? `${result.trimEnd()} ${interim}` : interim;
  }
  return result;
}
