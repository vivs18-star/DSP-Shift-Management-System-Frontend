import { useMutation, useQuery } from '@api/index';
import { TimeoutError, withTimeout } from '@api/utils/withTimeout';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { dspFormsRepository } from './repository';

const DSP_FORMS_QUERY_KEY = 'dsp-forms';
const DSP_FORM_SUBMISSION_QUERY_KEY = 'dsp-form-submission';

/**
 * Upper bound for the whole "my forms" lookup. The request timeout only starts
 * once axios sends the request; the auth interceptor (token decrypt, token
 * refresh and the retried request) runs before and around it, so the lookup
 * as a whole is bounded too and `/dsp/forms` can never stay on its list
 * skeletons (#1056).
 */
export const MY_FORMS_LOOKUP_TIMEOUT_MS = 30_000;

/**
 * One retry for transient failures only: auth/permission errors, 404s and
 * requests that already ran out of time will not change on a second try, and
 * retrying them would double how long the list shows its skeletons.
 */
export function shouldRetryDspForms(
  failureCount: number,
  error: unknown
): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof TimeoutError) return false;
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 403 || status === 404) return false;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return false;
    }
  }
  return true;
}

export function useDspForms() {
  return useQuery({
    queryKey: [DSP_FORMS_QUERY_KEY],
    queryFn: async () =>
      withTimeout(
        dspFormsRepository.listMyForms(),
        MY_FORMS_LOOKUP_TIMEOUT_MS,
        'Loading forms'
      ),
    // Offline, a paused query would never settle; let it fail so the page
    // shows its error state with a retry instead.
    networkMode: 'always',
    retry: shouldRetryDspForms,
    staleTime: 30_000
  });
}

export function useDspFormSubmission(
  templateId: string,
  templateVersionId: string,
  enabled = true
) {
  return useQuery({
    queryKey: [DSP_FORM_SUBMISSION_QUERY_KEY, templateId, templateVersionId],
    queryFn: async () =>
      dspFormsRepository.getMySubmission(templateId, templateVersionId),
    enabled: Boolean(templateId && templateVersionId && enabled),
    staleTime: 30_000
  });
}

export function useCreateDspFormSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      payload: Parameters<typeof dspFormsRepository.createSubmission>[0]
    ) => dspFormsRepository.createSubmission(payload),
    showToast: false,
    onSuccess: (_data, payload) => {
      const templateId =
        payload instanceof FormData
          ? String(payload.get('templateId') ?? '')
          : payload.templateId;

      queryClient.invalidateQueries({ queryKey: [DSP_FORMS_QUERY_KEY] });
      if (templateId) {
        queryClient.invalidateQueries({
          queryKey: [DSP_FORM_SUBMISSION_QUERY_KEY, templateId]
        });
      }
    }
  });
}
