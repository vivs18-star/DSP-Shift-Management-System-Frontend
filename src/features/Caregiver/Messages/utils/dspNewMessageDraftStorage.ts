const LEGACY_STORAGE_KEY = 'dsp-new-message-draft';

export type DspNewMessageDraft = {
  subject: string;
  message: string;
  recipientIds: string[];
};

function storageKey(userId: string | null | undefined): string {
  return userId ? `dsp-new-message-draft:${userId}` : LEGACY_STORAGE_KEY;
}

function normalizeDraft(raw: unknown): DspNewMessageDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<DspNewMessageDraft>;
  return {
    subject: typeof parsed.subject === 'string' ? parsed.subject : '',
    message: typeof parsed.message === 'string' ? parsed.message : '',
    recipientIds: Array.isArray(parsed.recipientIds)
      ? parsed.recipientIds.filter((id) => typeof id === 'string')
      : []
  };
}

export function hasDspNewMessageDraftContent(
  draft: DspNewMessageDraft
): boolean {
  return (
    draft.subject.trim().length > 0 ||
    draft.message.trim().length > 0 ||
    draft.recipientIds.length > 0
  );
}

export function readDspNewMessageDraft(
  userId?: string | null
): DspNewMessageDraft | null {
  try {
    const key = storageKey(userId);
    let raw = localStorage.getItem(key);

    if (!raw && userId) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }

    if (!raw) return null;
    const draft = normalizeDraft(JSON.parse(raw));
    if (!draft || !hasDspNewMessageDraftContent(draft)) return null;
    return draft;
  } catch {
    return null;
  }
}

export function writeDspNewMessageDraft(
  draft: DspNewMessageDraft,
  userId?: string | null
): void {
  localStorage.setItem(storageKey(userId), JSON.stringify(draft));
}

export function clearDspNewMessageDraft(userId?: string | null): void {
  try {
    localStorage.removeItem(storageKey(userId));
    if (userId) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    /* localStorage may be unavailable */
  }
}

export function hasDspNewMessageDraft(userId?: string | null): boolean {
  return readDspNewMessageDraft(userId) !== null;
}
