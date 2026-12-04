import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  dspApplicationPublicApi,
  dspApplicationRepository,
  type ApplicationDetail,
  type ApplicationListResponse,
  type ConvertResponse,
  type FormContextResponse,
  type LinkInfoResponse,
  type SubmitApplicationPayload
} from './repositories/dspApplication';

// ─── Keys ─────────────────────────────────────────────────────────

export const dspApplicationKeys = {
  all: ['dsp-applications'] as const,
  count: () => [...dspApplicationKeys.all, 'count'] as const,
  list: (filters: Record<string, unknown>) =>
    [...dspApplicationKeys.all, 'list', filters] as const,
  detail: (id: string) => [...dspApplicationKeys.all, 'detail', id] as const,
  link: () => [...dspApplicationKeys.all, 'link'] as const,
  inviteEmailTemplate: () =>
    [...dspApplicationKeys.all, 'invite-email-template'] as const,
  publicForm: (token: string) => ['dsp-application-public', token] as const
};

// ─── Public hooks ─────────────────────────────────────────────────

export const usePublicFormContext = (token: string) =>
  useQuery<FormContextResponse>({
    queryKey: dspApplicationKeys.publicForm(token),
    queryFn: () => dspApplicationPublicApi.getFormContext(token),
    enabled: !!token,
    staleTime: 5 * 60 * 1000
  });

export const useSubmitApplication = (token: string) => {
  return useMutation<{ id: string }, Error, SubmitApplicationPayload>({
    mutationFn: (payload) => dspApplicationPublicApi.submit(token, payload)
  });
};

// ─── Admin hooks ──────────────────────────────────────────────────

export const useApplicationCount = () =>
  useQuery<number>({
    queryKey: dspApplicationKeys.count(),
    queryFn: () => dspApplicationRepository.getCount(),
    staleTime: 30_000
  });

export const useApplicationList = (
  filters: Record<string, string | number | boolean | undefined>
) =>
  useQuery<ApplicationListResponse>({
    queryKey: dspApplicationKeys.list(filters),
    queryFn: () => dspApplicationRepository.list(filters)
  });

export const useApplicationDetail = (id: string) =>
  useQuery<ApplicationDetail>({
    queryKey: dspApplicationKeys.detail(id),
    queryFn: () => dspApplicationRepository.getDetail(id),
    enabled: !!id
  });

export const useArchiveApplication = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dspApplicationRepository.archive(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dspApplicationKeys.all });
    }
  });
};

export const useConvertApplication = () => {
  const qc = useQueryClient();
  return useMutation<ConvertResponse, Error, string>({
    mutationFn: (id: string) => dspApplicationRepository.convert(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dspApplicationKeys.all });
    }
  });
};

export const useLinkInfo = () =>
  useQuery<LinkInfoResponse>({
    queryKey: dspApplicationKeys.link(),
    queryFn: () => dspApplicationRepository.getLinkInfo(),
    staleTime: 60_000
  });

export const useRegenerateLink = () => {
  const qc = useQueryClient();
  return useMutation<LinkInfoResponse>({
    mutationFn: () => dspApplicationRepository.regenerateLink(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dspApplicationKeys.link() });
    }
  });
};

export const useToggleLink = () => {
  const qc = useQueryClient();
  return useMutation<LinkInfoResponse, Error, boolean>({
    mutationFn: (enabled) => dspApplicationRepository.toggleLink(enabled),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dspApplicationKeys.link() });
    }
  });
};

export const useEmailLink = () =>
  useMutation<void, Error, { to: string }>({
    mutationFn: ({ to }) => dspApplicationRepository.emailLink(to)
  });

export const useDspInviteEmailTemplate = () =>
  useQuery({
    queryKey: dspApplicationKeys.inviteEmailTemplate(),
    queryFn: () => dspApplicationRepository.getInviteEmailTemplate(),
    staleTime: 60_000
  });

export const useUpdateDspInviteEmailTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { subject: string; body: string }) =>
      dspApplicationRepository.updateInviteEmailTemplate(payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: dspApplicationKeys.inviteEmailTemplate()
      });
    }
  });
};

export const useBulkInviteEmail = () =>
  useMutation({
    mutationFn: (emails: string[]) =>
      dspApplicationRepository.bulkInviteEmail(emails)
  });
