import { useCallback, useMemo, useState } from 'react';

import { useAlignCarePlanItem } from '@api/shiftCarePlan';
import { showToast } from '@helper/index';
import { isAxiosError } from 'axios';

import i18n from '@/i18n';

import {
  AI_STATUS_TAG,
  buildAcceptedAiFlags,
  buildEditedAiFlags,
  buildErrorAiFlags,
  buildRejectedAiFlags,
  buildSuggestionAiFlags,
  buildUnresolvedAiFlags,
  deriveAiStatusFromComment,
  getAiFlagsFromItem
} from './carePlanAiAssist';

import type {
  CarePlanAiFlags,
  CarePlanAiSuggestionStatus,
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus
} from '@api/types/shiftCarePlan.dto';

type ItemPatch = {
  status: ShiftCarePlanItemStatus;
  comment?: string;
  aiFlags?: CarePlanAiFlags | null;
};

/** Status chosen in the completion modal, before it has been saved. */
export type CarePlanCompletionStatus = string;

type Params = {
  visitId: string | undefined;
  items: ShiftCarePlanItemDTO[];
  onItemChange: (itemId: string, patch: ItemPatch) => void | Promise<void>;
};

function getAiAssistErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string | string[] }
      | undefined;
    const apiMessage = data?.message;
    if (Array.isArray(apiMessage) && apiMessage[0]) {
      return String(apiMessage[0]);
    }
    if (typeof apiMessage === 'string' && apiMessage.trim()) {
      return apiMessage;
    }
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      return i18n.t('newShift.carePlanAi.serviceUnavailable', { ns: 'dsp' });
    }
    if (!error.response) {
      return i18n.t('newShift.carePlanAi.serviceUnavailable', { ns: 'dsp' });
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return i18n.t('newShift.carePlanAi.generateFailed', { ns: 'dsp' });
}

export function useShiftCarePlanAiAssist({
  visitId,
  items,
  onItemChange
}: Params) {
  const { mutateAsync: alignItem, isPending } = useAlignCarePlanItem();
  const [generatingItemId, setGeneratingItemId] = useState<string | null>(null);
  const [pendingSuggestions, setPendingSuggestions] = useState<
    Record<string, string>
  >({});

  const persistAiFlags = useCallback(
    async (item: ShiftCarePlanItemDTO, aiFlags: CarePlanAiFlags) => {
      // The completion modal has not saved this item yet. Patching it here
      // would push the stale PENDING status over what the align call synced,
      // and the modal writes the flags with the comment on save anyway.
      if (item.status === 'PENDING') return;
      try {
        await onItemChange(item.id, {
          status: item.status,
          comment: item.comment ?? undefined,
          aiFlags
        });
      } catch {
        /* Local/flag persistence must not block user-facing error toasts. */
      }
    },
    [onItemChange]
  );

  const generateSuggestion = useCallback(
    async (
      itemId: string,
      draftComment?: string,
      draftStatus?: CarePlanCompletionStatus
    ) => {
      if (!visitId) {
        showToast(
          i18n.t('newShift.carePlanAi.startShiftFirst', { ns: 'dsp' }),
          'ERROR'
        );
        return;
      }
      if (generatingItemId || isPending) {
        showToast(
          i18n.t('newShift.carePlanAi.inProgress', { ns: 'dsp' }),
          'INFO'
        );
        return;
      }

      const item = items.find((row) => row.id === itemId);
      if (!item) {
        showToast(
          i18n.t('newShift.carePlanAi.itemNotFound', { ns: 'dsp' }),
          'ERROR'
        );
        return;
      }

      // The completion modal generates before its status is saved, so trust the
      // status the caregiver picked there (built-in or custom). Pending is blocked.
      const effectiveStatus = draftStatus ?? item.status;
      if (!effectiveStatus || effectiveStatus === 'PENDING') {
        showToast(
          i18n.t('newShift.carePlanAi.statusRequired', { ns: 'dsp' }),
          'ERROR'
        );
        return;
      }

      setGeneratingItemId(itemId);

      try {
        const result = await alignItem({
          visitId,
          carePlanId: item.id,
          status: effectiveStatus,
          comment: draftComment ?? item.comment ?? undefined
        });
        if (!result?.suggestion || result.unresolved) {
          setPendingSuggestions((prev) => {
            const next = { ...prev };
            delete next[itemId];
            return next;
          });
          // Toast first — flag persistence must not swallow the failure signal.
          showToast(
            i18n.t('newShift.carePlanAi.noSuggestion', { ns: 'dsp' }),
            'ERROR'
          );
          await persistAiFlags(item, buildUnresolvedAiFlags(item.aiFlags));
          return;
        }

        setPendingSuggestions((prev) => ({
          ...prev,
          [itemId]: result.suggestion as string
        }));
        await persistAiFlags(
          item,
          buildSuggestionAiFlags(result.suggestion, item.aiFlags)
        );
      } catch (error) {
        const message = getAiAssistErrorMessage(error);
        showToast(message, 'ERROR');
        await persistAiFlags(item, buildErrorAiFlags(message, item.aiFlags));
      } finally {
        setGeneratingItemId(null);
      }
    },
    [visitId, generatingItemId, isPending, items, persistAiFlags, alignItem]
  );

  const acceptSuggestion = useCallback(
    async (
      itemId: string,
      suggestion: string,
      draftStatus?: CarePlanCompletionStatus
    ) => {
      const item = items.find((row) => row.id === itemId);
      if (!item) return;

      const aiFlags = buildAcceptedAiFlags(suggestion, item.aiFlags);
      await onItemChange(item.id, {
        status: draftStatus ?? item.status,
        comment: suggestion,
        aiFlags
      });
      setPendingSuggestions((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    },
    [items, onItemChange]
  );

  const rejectSuggestion = useCallback(
    async (itemId: string) => {
      const item = items.find((row) => row.id === itemId);
      if (!item) return;

      await persistAiFlags(item, buildRejectedAiFlags(item.aiFlags));
      setPendingSuggestions((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    },
    [items, persistAiFlags]
  );

  const handleCommentEdited = useCallback(
    async (itemId: string, comment: string) => {
      const item = items.find((row) => row.id === itemId);
      if (!item) return;

      const currentFlags = getAiFlagsFromItem(item.aiFlags);
      const derivedStatus = deriveAiStatusFromComment(currentFlags, comment);
      if (
        derivedStatus === 'edited' &&
        currentFlags.aiSuggestionStatus === 'accepted'
      ) {
        await persistAiFlags(item, buildEditedAiFlags(item.aiFlags));
      }
    },
    [items, persistAiFlags]
  );

  const isGeneratingItem = useCallback(
    (itemId: string) => generatingItemId === itemId,
    [generatingItemId]
  );

  const getDisplayStatus = useCallback(
    (
      item: ShiftCarePlanItemDTO,
      draftComment: string
    ): CarePlanAiSuggestionStatus => {
      if (generatingItemId === item.id) return 'generating';
      const flags = getAiFlagsFromItem(item.aiFlags);
      return deriveAiStatusFromComment(flags, draftComment);
    },
    [generatingItemId]
  );

  const getPendingSuggestion = useCallback(
    (itemId: string) => pendingSuggestions[itemId] ?? null,
    [pendingSuggestions]
  );

  const clearPendingSuggestion = useCallback((itemId: string) => {
    setPendingSuggestions((prev) => {
      if (!prev[itemId]) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  }, []);

  const statusTags = useMemo(() => AI_STATUS_TAG, []);

  return {
    generateSuggestion,
    acceptSuggestion,
    rejectSuggestion,
    handleCommentEdited,
    getDisplayStatus,
    getPendingSuggestion,
    clearPendingSuggestion,
    statusTags,
    isGeneratingItem
  };
}
