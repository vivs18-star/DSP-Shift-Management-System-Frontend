import { useMutation, useQuery } from '@api/index';
import { documentValidationRepository } from '@api/repositories/documentValidation';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';

import type {
  DocumentValidationFindingsPageDTO,
  DocumentValidationFindingsQueryDTO,
  ReviewDocumentValidationFindingDTO
} from '@api/types/documentValidation.dto';

export const documentValidationQueryKeys = {
  all: ['document-validation'] as const,
  findings: (params: DocumentValidationFindingsQueryDTO) =>
    ['document-validation', 'findings', params] as const
};

export const useGetDocumentValidationFindings = (
  params: DocumentValidationFindingsQueryDTO
) =>
  useQuery<DocumentValidationFindingsPageDTO>({
    queryKey: documentValidationQueryKeys.findings(params),
    queryFn: () => documentValidationRepository.getFindings(params),
    placeholderData: keepPreviousData,
    staleTime: 0
  });

export const useReviewDocumentValidationFinding = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['document-validation', 'review'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: ReviewDocumentValidationFindingDTO;
    }) => documentValidationRepository.reviewFinding(id, data),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: documentValidationQueryKeys.all
      });
    }
  });
};
