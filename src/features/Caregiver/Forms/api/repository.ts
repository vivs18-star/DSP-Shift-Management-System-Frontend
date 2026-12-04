import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { formSubmissionRepository } from '@features/admin/FormBuilder/api/submission-repository';

import type {
  CreateFormSubmissionPayload,
  DspFormTemplateListItem,
  FormSubmissionDTO
} from '@features/admin/FormBuilder/api/types';

/**
 * Upper bound for `GET /form-template/my-forms`. Without it a request that
 * never answers keeps `/dsp/forms` on its list skeletons forever (#1056).
 */
export const MY_FORMS_REQUEST_TIMEOUT_MS = 15_000;

export class DspFormsRepository extends BaseApiClient {
  async listMyForms(): Promise<ResponseData<DspFormTemplateListItem[]>> {
    const response = await this.get<ResponseData<DspFormTemplateListItem[]>>(
      '/form-template/my-forms',
      { timeout: MY_FORMS_REQUEST_TIMEOUT_MS }
    );
    return response.data;
  }

  async getMySubmission(
    templateId: string,
    templateVersionId: string
  ): Promise<ResponseData<FormSubmissionDTO | null>> {
    const response = await this.get<ResponseData<FormSubmissionDTO | null>>(
      `/form-submission/my-submission/${templateId}/${templateVersionId}`
    );
    return response.data;
  }

  async createSubmission(
    payload: CreateFormSubmissionPayload | FormData
  ): Promise<ResponseData<FormSubmissionDTO>> {
    return formSubmissionRepository.create(payload);
  }
}

export const dspFormsRepository = new DspFormsRepository();
