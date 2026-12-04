import { useMutation, useQuery } from '@api/index';
import { handoffRepository } from '@api/repositories/handoff';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import type {
  HandoffAcknowledgeResponseDTO,
  HandoffRecapDTO
} from '@api/types/handoff.dto';

export const handoffQueryKeys = {
  recap: (visitId: string) => ['shift-handoff', visitId] as const
};

type ApiBody<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

/** Silent fetch for review mode — never shows error toasts. */
export async function fetchHandoffRecap(
  visitId: string
): Promise<HandoffRecapDTO | null> {
  try {
    const response = await handoffRepository.getHandoff(visitId);
    const body = response.data as ApiBody<HandoffRecapDTO> | HandoffRecapDTO;
    if (body && typeof body === 'object' && 'data' in body && body.data) {
      return body.data;
    }
    return body as HandoffRecapDTO;
  } catch {
    return null;
  }
}

export const useGetShiftHandoff = (
  visitId: string | undefined,
  enabled: boolean
) =>
  useQuery({
    queryKey: handoffQueryKeys.recap(visitId ?? ''),
    queryFn: async () => {
      try {
        const response = await handoffRepository.getHandoff(visitId as string);
        const body = response.data as ApiBody<HandoffRecapDTO>;
        // Custom `@api` useQuery always returns `res?.data` — wrap payload.
        return { data: body?.data ?? null };
      } catch (err) {
        if (isAxiosError(err) && err.response?.status === 404) {
          return { data: null };
        }
        throw err;
      }
    },
    enabled: Boolean(visitId) && enabled,
    retry: false,
    showToast: false
  });

export const useAcknowledgeShiftHandoff = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (visitId: string) => {
      const response = await handoffRepository.acknowledgeHandoff(visitId);
      const body = response.data as ApiBody<HandoffAcknowledgeResponseDTO>;
      return body?.data ?? (response.data as HandoffAcknowledgeResponseDTO);
    },
    showToast: false,
    onSuccess: (_data, visitId) => {
      queryClient.removeQueries({ queryKey: handoffQueryKeys.recap(visitId) });
      queryClient.invalidateQueries({ queryKey: ['get-local-visit', visitId] });
    }
  });
};
