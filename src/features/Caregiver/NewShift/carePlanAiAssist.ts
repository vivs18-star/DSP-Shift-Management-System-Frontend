import type {
  CarePlanAiFlags,
  CarePlanAiSuggestionStatus
} from '@api/types/shiftCarePlan.dto';

export const AI_STATUS_TAG: Record<
  Exclude<CarePlanAiSuggestionStatus, 'idle' | 'generating' | 'error'>,
  { label: string; bg: string; text: string }
> = {
  accepted: {
    label: 'Accepted',
    bg: 'bg-green-100 dark:bg-green-900/30',
    text: 'text-green-800 dark:text-green-300'
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-red-100 dark:bg-red-900/30',
    text: 'text-red-800 dark:text-red-300'
  },
  edited: {
    label: 'Edited',
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-800 dark:text-blue-300'
  },
  unresolved: {
    label: 'Unresolved',
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    text: 'text-amber-800 dark:text-amber-300'
  }
};

export function getAiFlagsFromItem(
  aiFlags?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return aiFlags ?? {};
}

export function deriveAiStatusFromComment(
  aiFlags: CarePlanAiFlags,
  currentComment: string
): CarePlanAiSuggestionStatus {
  const status = aiFlags.aiSuggestionStatus ?? 'idle';
  if (status === 'edited') return 'edited';
  if (status !== 'accepted') return status;

  const acceptedSnapshot = (aiFlags.acceptedSnapshot ?? '').trim();
  const comment = currentComment.trim();
  if (acceptedSnapshot && comment !== acceptedSnapshot) {
    return 'edited';
  }
  return 'accepted';
}

export function buildAcceptedAiFlags(
  suggestion: string,
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'accepted',
    suggestedText: suggestion,
    acceptedSnapshot: suggestion,
    generatedAt: existing?.generatedAt ?? new Date().toISOString(),
    lastError: null
  };
}

export function buildRejectedAiFlags(
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'rejected',
    lastError: null
  };
}

export function buildUnresolvedAiFlags(
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'unresolved',
    suggestedText: null,
    lastError: null
  };
}

export function buildEditedAiFlags(
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'edited',
    lastError: null
  };
}

export function buildErrorAiFlags(
  message: string,
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'error',
    lastError: message
  };
}

export function buildSuggestionAiFlags(
  suggestion: string,
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags {
  return {
    ...existing,
    aiSuggestionStatus: 'idle',
    suggestedText: suggestion,
    generatedAt: new Date().toISOString(),
    lastError: null
  };
}

/** Persist AI metadata when a user saves a comment (manual save, not Accept). */
export function buildSavedCommentAiFlags(
  savedComment: string,
  existing?: CarePlanAiFlags | null
): CarePlanAiFlags | null {
  const flags = getAiFlagsFromItem(existing);
  const saved = savedComment.trim();
  if (!saved) return null;

  const suggested = (flags.suggestedText ?? '').trim();
  const acceptedSnapshot = (flags.acceptedSnapshot ?? '').trim();

  if (flags.aiSuggestionStatus === 'accepted') {
    if (acceptedSnapshot && saved !== acceptedSnapshot) {
      return buildEditedAiFlags(existing);
    }
    return null;
  }

  if (suggested && saved === suggested) {
    return buildAcceptedAiFlags(saved, existing);
  }

  if (suggested && saved !== suggested) {
    return {
      ...flags,
      aiSuggestionStatus: 'edited',
      acceptedSnapshot: saved,
      lastError: null
    };
  }

  return null;
}
