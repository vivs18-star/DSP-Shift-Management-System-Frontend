import type { InfinitePageResponse } from '@/types';

/**
 * `GET /visit` answers with a different payload per caller role: a DSP gets all
 * of their own visits under `data`, while admin / care coordinator get a
 * paginated page under `rows`. Offline sync runs for every role, so it must
 * accept either shape.
 */
export type VisitListPayload<T> = Partial<InfinitePageResponse<T>> & {
  data?: T[];
};

export const extractVisitListRows = <T>(
  payload: VisitListPayload<T> | null | undefined
): T[] => {
  if (Array.isArray(payload?.rows)) {
    return payload.rows;
  }
  if (Array.isArray(payload?.data)) {
    return payload.data;
  }
  return [];
};
