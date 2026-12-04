import { CARE_COORDINATOR_KEYS } from '@api/common/careCoordinator.queryKey';
import { PATIENT_KEYS_NAME } from '@api/common/patient.queryKey';
import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import { bulkImportRepository } from '@api/repositories/bulkImport';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation } from '.';

import type {
  BulkImportEntity,
  BulkImportRequest
} from '@api/types/bulkImport.dto';

/** List query keys to refresh after records of `entity` were created. */
export const bulkImportListKeys = (entity: BulkImportEntity): string[] => {
  switch (entity) {
    case 'care-coordinator':
      return [CARE_COORDINATOR_KEYS.LIST];
    case 'client':
      return [PATIENT_KEYS_NAME.LIST];
    case 'dsp':
    case 'responsible-party':
    default:
      return [USER_KEYS_NAME.LIST];
  }
};

/** Downloads `{entity}-import-template.csv` through the authenticated client. */
export const downloadBulkImportTemplate = async (
  entity: BulkImportEntity,
  example = false
): Promise<void> => {
  const { blob, filename } = await bulkImportRepository.downloadTemplate(
    entity,
    example
  );
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

/** Runs a dry-run validation or a real import; refreshes the entity's lists after a real one. */
export const useRunBulkImport = (onProgress?: (percent: number) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: BulkImportRequest) =>
      bulkImportRepository.runImport(request, onProgress),
    showToast: true,
    onSuccess: (response, variables) => {
      if (variables.dryRun || !response?.data?.created) return;
      for (const key of bulkImportListKeys(variables.entity)) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    }
  });
};
