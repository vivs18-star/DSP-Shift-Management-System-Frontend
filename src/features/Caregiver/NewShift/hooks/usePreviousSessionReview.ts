import { useCallback, useEffect, useMemo, useState } from 'react';

import { useGetPreviousSessionReview } from '@api/previousSessionReview';

import type { OptionTypeGlobal } from '@/types';

import {
  ackPreviousSessionReview,
  buildAutofillCandidateFromPreviousSessionReview,
  isPreviousSessionReviewAcked
} from '../utils/previousSessionReviewUtils';
import { applyShiftAutofill } from '../utils/shiftAutofillUtils';

import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';
import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

type ApplyShiftAutofillParams = Parameters<typeof applyShiftAutofill>[0];

type PreviousSessionAutoFillParams = {
  setValue: ApplyShiftAutofillParams['setValue'];
  handleItemChange: ApplyShiftAutofillParams['handleItemChange'];
  typeOptions: OptionTypeGlobal[];
  carePlanItems: ShiftCarePlanItemDTO[];
};

type PreviousSessionAutoFillResult = Awaited<
  ReturnType<typeof applyShiftAutofill>
>;

export function usePreviousSessionReview(params: {
  visitId?: string;
  shiftRunning: boolean;
  /** True while 2-to-1 handoff acknowledge modal is showing */
  handoffBlocksPrompt: boolean;
}) {
  const { visitId, shiftRunning, handoffBlocksPrompt } = params;
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isAcked, setIsAcked] = useState(() =>
    visitId ? isPreviousSessionReviewAcked(visitId) : false
  );

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const shouldFetch = shiftRunning && Boolean(visitId) && isOnline;

  const {
    data: review,
    isLoading,
    isError,
    isFetched: queryFetched,
    refetch
  } = useGetPreviousSessionReview(visitId, shouldFetch);

  const hasPrior = Boolean(review);
  const isFetched = !shouldFetch || queryFetched;
  const hasError = shouldFetch && isError;

  useEffect(() => {
    setIsAcked(visitId ? isPreviousSessionReviewAcked(visitId) : false);
    setIsPromptOpen(false);
    setIsPreviewOpen(false);
  }, [visitId]);

  useEffect(() => {
    if (
      hasPrior &&
      !isAcked &&
      shiftRunning &&
      !handoffBlocksPrompt &&
      !hasError
    ) {
      setIsPromptOpen(true);
    }
  }, [handoffBlocksPrompt, hasError, hasPrior, isAcked, shiftRunning]);

  const ackCurrentVisit = useCallback(() => {
    if (!visitId) return;
    ackPreviousSessionReview(visitId);
    setIsAcked(true);
  }, [visitId]);

  const openPreview = useCallback(() => {
    if (!review && !hasError) return;
    setIsPreviewOpen(true);
  }, [hasError, review]);

  const closePreview = useCallback(() => {
    setIsPreviewOpen(false);
  }, []);

  const onReview = useCallback(() => {
    ackCurrentVisit();
    setIsPromptOpen(false);
    if (review) setIsPreviewOpen(true);
  }, [ackCurrentVisit, review]);

  const onDismiss = useCallback(() => {
    ackCurrentVisit();
    setIsPromptOpen(false);
  }, [ackCurrentVisit]);

  const onAutoFill = useCallback(
    async (
      autofillParams: PreviousSessionAutoFillParams
    ): Promise<PreviousSessionAutoFillResult | null> => {
      if (!review) return null;

      const candidate = buildAutofillCandidateFromPreviousSessionReview(review);
      if (!candidate) return null;

      setIsApplying(true);
      try {
        const result = await applyShiftAutofill({
          candidate,
          setValue: autofillParams.setValue,
          handleItemChange: autofillParams.handleItemChange,
          typeOptions: autofillParams.typeOptions,
          carePlanItems: autofillParams.carePlanItems
        });
        setIsPreviewOpen(false);
        return result;
      } finally {
        setIsApplying(false);
      }
    },
    [review]
  );

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const canAutofill = Boolean(review?.canAutofill && review.visitPrefill);
  const showHeaderButton = shiftRunning && (hasPrior || hasError);

  return useMemo(
    () => ({
      hasPrior,
      review: review as PreviousSessionReviewDTO | null | undefined,
      isPromptOpen,
      isPreviewOpen,
      isLoading: shouldFetch && isLoading,
      isApplying,
      hasError,
      isFetched,
      canAutofill,
      showHeaderButton,
      openPreview,
      closePreview,
      onReview,
      onDismiss,
      onAutoFill,
      retry
    }),
    [
      canAutofill,
      closePreview,
      hasError,
      hasPrior,
      isApplying,
      isFetched,
      isLoading,
      isPreviewOpen,
      isPromptOpen,
      onAutoFill,
      onDismiss,
      onReview,
      openPreview,
      retry,
      review,
      shiftRunning,
      shouldFetch,
      showHeaderButton
    ]
  );
}
