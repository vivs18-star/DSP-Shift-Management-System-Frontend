import { BaseApiClient } from '@api/BaseApiClient';

import type {
  DocumentValidationFindingDTO,
  DocumentValidationFindingsPageDTO,
  DocumentValidationFindingsQueryDTO,
  ReviewDocumentValidationFindingDTO
} from '@api/types/documentValidation.dto';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class DocumentValidationRepository extends BaseApiClient {
  private readonly basePath = '/document-validation';

  async getFindings(params: DocumentValidationFindingsQueryDTO) {
    const response = await this.get<
      ApiEnvelope<DocumentValidationFindingsPageDTO>
    >(`${this.basePath}/findings`, { params });
    return response.data;
  }

  async reviewFinding(id: string, data: ReviewDocumentValidationFindingDTO) {
    const response = await this.patch<
      ApiEnvelope<DocumentValidationFindingDTO>
    >(`${this.basePath}/findings/${id}/review`, data);
    return response.data;
  }
}

export const documentValidationRepository = new DocumentValidationRepository();
