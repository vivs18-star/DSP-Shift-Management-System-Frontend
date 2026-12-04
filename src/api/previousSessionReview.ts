import { useQuery } from '@api/index';
import { previousSessionReviewRepository } from '@api/repositories/previousSessionReview';
import { isValidVisitUuid } from '@/helper';
import { isAxiosError } from 'axios';

import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';

export const previousSessionReviewQueryKeys = {
  review: (visitId: string) =>
    ['previous-session-review', visitId] as const
};

type ApiBody<T> = { success?: boolean; data?: T; message?: string };

export async function fetchPreviousSessionReview(
  visitId: string
): Promise<PreviousSessionReviewDTO | null> {
  try {
    const response =
      await previousSessionReviewRepository.getPreviousSessionReview(visitId);
    const body = response.data as
      | ApiBody<PreviousSessionReviewDTO | null>
      | PreviousSessionReviewDTO;
    if (body && typeof body === 'object' && 'data' in body) {
      return (body.data as PreviousSessionReviewDTO | null) ?? null;
    }
    return (body as PreviousSessionReviewDTO) ?? null;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

export const useGetPreviousSessionReview = (
  visitId: string | undefined,
  enabled: boolean
) =>
  useQuery({
    queryKey: previousSessionReviewQueryKeys.review(visitId ?? ''),
    queryFn: async () => {
      const data = await fetchPreviousSessionReview(visitId as string);
      return { data };
    },
    enabled: Boolean(visitId && isValidVisitUuid(visitId)) && enabled,
    retry: false,
    showToast: false
  });
