import {
  dspMatchRepository,
  type SearchDspMatchPayload
} from './repositories/dspMatch';

import { useMutation } from '.';

export const dspMatchKeys = {
  all: ['dsp-match'] as const,
  search: (payload: SearchDspMatchPayload) =>
    [...dspMatchKeys.all, 'search', payload] as const
};

export const useSearchDspMatch = () => {
  return useMutation({
    mutationKey: [...dspMatchKeys.all, 'search'],
    mutationFn: (payload: SearchDspMatchPayload) =>
      dspMatchRepository.search(payload),
    showToast: false
  });
};
