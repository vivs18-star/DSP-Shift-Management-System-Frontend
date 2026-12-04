import { useMutation, useQuery } from '@api/index';
import { useQueryClient } from '@tanstack/react-query';

import { integrationsRepository } from './repository';

import type {
  BillingExportTarget,
  SaveeXPRESTemplatePayload,
  eXPRESBillingCsvPayload,
  eXPRESBillingCsvResponse,
  eXPRESExportFilters,
  eXPRESExportRowsResponse,
  eXPRESTemplate
} from './types';

const integrationsKeys = {
  templates: (archived = false) =>
    ['integrations', 'eXPRES', 'templates', { archived }] as const,
  billingExportTargets: ['integrations', 'billing-export-targets'] as const,
  exportRows: (filters: eXPRESExportFilters) =>
    ['integrations', 'eXPRES', 'export-rows', filters] as const
};

const invalidateBillingTargets = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  void queryClient.invalidateQueries({
    queryKey: integrationsKeys.billingExportTargets
  });
};

const invalidateTemplates = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  void queryClient.invalidateQueries({
    queryKey: ['integrations', 'eXPRES', 'templates']
  });
};

export const useGeteXPRESExportRows = (
  filters: eXPRESExportFilters,
  enabled = true
) =>
  useQuery<eXPRESExportRowsResponse>({
    queryKey: integrationsKeys.exportRows(filters),
    queryFn: () => integrationsRepository.getExportRows(filters),
    enabled
  });

export const useGeteXPRESTemplates = (archived = false) =>
  useQuery<eXPRESTemplate[]>({
    queryKey: integrationsKeys.templates(archived),
    queryFn: () => integrationsRepository.getTemplates(archived)
  });

export const useBillingExportTargets = (enabled = true) =>
  useQuery<BillingExportTarget[]>({
    queryKey: integrationsKeys.billingExportTargets,
    queryFn: () => integrationsRepository.getBillingExportTargets(),
    enabled
  });

export const useExporteXPRESBillingCsv = () =>
  useMutation({
    mutationKey: ['export-eXPRES-billing-csv'],
    showToast: false,
    mutationFn: async (payload: eXPRESBillingCsvPayload) => {
      const response = await integrationsRepository.exportBillingCsv(payload);
      return response as {
        data: eXPRESBillingCsvResponse;
        message?: string;
      };
    }
  });

export const useSaveeXPRESTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      file
    }: {
      id?: string;
      payload: SaveeXPRESTemplatePayload | Partial<SaveeXPRESTemplatePayload>;
      file?: File | null;
    }) => {
      const response = id
        ? integrationsRepository.updateTemplate(id, payload)
        : integrationsRepository.createTemplate(
            payload as SaveeXPRESTemplatePayload
          );
      const saved = await response;
      return file
        ? integrationsRepository.uploadTemplateFile(saved.data.id, file)
        : saved;
    },
    onSuccess: (response) => {
      queryClient.setQueryData<eXPRESTemplate[]>(
        integrationsKeys.templates(false),
        (current) => {
          const templates = current ?? [];
          const saved = response.data;
          const exists = templates.some((template) => template.id === saved.id);
          const next = exists
            ? templates.map((template) =>
                template.id === saved.id
                  ? saved
                  : saved.displayOnBilling
                    ? { ...template, displayOnBilling: false }
                    : template
              )
            : [saved, ...templates];
          return next;
        }
      );
      invalidateTemplates(queryClient);
      invalidateBillingTargets(queryClient);
    }
  });
};

export const useArchiveeXPRESTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => integrationsRepository.deleteTemplate(id),
    onSuccess: (response) => {
      queryClient.setQueryData<eXPRESTemplate[]>(
        integrationsKeys.templates(false),
        (current) =>
          current?.filter((template) => template.id !== response.data.id) ?? []
      );
      invalidateTemplates(queryClient);
      invalidateBillingTargets(queryClient);
    }
  });
};

/** @deprecated Use useArchiveeXPRESTemplate */
export const useDeleteeXPRESTemplate = useArchiveeXPRESTemplate;

export const useRestoreeXPRESTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => integrationsRepository.restoreTemplate(id),
    onSuccess: () => {
      invalidateTemplates(queryClient);
      invalidateBillingTargets(queryClient);
    }
  });
};
