import { useMutation } from '@api/index';
import {
  clientNoteSummaryRepository,
  type ClientNoteSummaryPayload,
  type ClientNoteSummaryResult
} from '@api/repositories/clientNoteSummary';

export const useSummarizeClientNotes = () =>
  useMutation<ClientNoteSummaryResult, Error, ClientNoteSummaryPayload>({
    showToast: false,
    mutationFn: async (payload) => {
      const response =
        await clientNoteSummaryRepository.summarizeNotes(payload);
      return response.data;
    }
  });
