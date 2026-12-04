import { BaseApiClient } from '@api/BaseApiClient';

import type {
  BillingExportTarget,
  SaveeXPRESTemplatePayload,
  eXPRESBillingCsvPayload,
  eXPRESBillingCsvResponse,
  eXPRESExportFilters,
  eXPRESExportRowsResponse,
  eXPRESTemplate
} from './types';
import type { ResponseData } from '@api/types';

export class IntegrationsRepository extends BaseApiClient {
  private readonly basePath = '/integrations/eXPRES';
  private readonly integrationsPath = '/integrations';

  async getExportRows(
    filters: eXPRESExportFilters
  ): Promise<ResponseData<eXPRESExportRowsResponse>> {
    const response = await this.get<ResponseData<eXPRESExportRowsResponse>>(
      `${this.basePath}/export-rows`,
      { params: filters }
    );
    return response.data;
  }

  async getBillingExportTargets(): Promise<
    ResponseData<BillingExportTarget[]>
  > {
    const response = await this.get<ResponseData<BillingExportTarget[]>>(
      `${this.integrationsPath}/billing-export-targets`
    );
    return response.data;
  }

  async exportBillingCsv(
    payload: eXPRESBillingCsvPayload
  ): Promise<ResponseData<eXPRESBillingCsvResponse>> {
    const response = await this.post<ResponseData<eXPRESBillingCsvResponse>>(
      `${this.basePath}/billing-csv`,
      payload
    );
    return response.data;
  }

  async getTemplates(
    archived = false
  ): Promise<ResponseData<eXPRESTemplate[]>> {
    const response = await this.get<ResponseData<eXPRESTemplate[]>>(
      `${this.basePath}/templates`,
      { params: archived ? { archived: true } : undefined }
    );
    return response.data;
  }

  async createTemplate(
    payload: SaveeXPRESTemplatePayload
  ): Promise<ResponseData<eXPRESTemplate>> {
    const response = await this.post<ResponseData<eXPRESTemplate>>(
      `${this.basePath}/templates`,
      payload
    );
    return response.data;
  }

  async updateTemplate(
    id: string,
    payload: Partial<SaveeXPRESTemplatePayload>
  ): Promise<ResponseData<eXPRESTemplate>> {
    const response = await this.patch<ResponseData<eXPRESTemplate>>(
      `${this.basePath}/templates/${id}`,
      payload
    );
    return response.data;
  }

  async uploadTemplateFile(
    id: string,
    file: File
  ): Promise<ResponseData<eXPRESTemplate>> {
    const body = new FormData();
    body.append('file', file);
    const response = await this.post<ResponseData<eXPRESTemplate>>(
      `${this.basePath}/templates/${id}/file`,
      body
    );
    return response.data;
  }

  async deleteTemplate(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/templates/${id}`
    );
    return response.data;
  }

  async restoreTemplate(id: string): Promise<ResponseData<eXPRESTemplate>> {
    const response = await this.post<ResponseData<eXPRESTemplate>>(
      `${this.basePath}/templates/${id}/restore`,
      {}
    );
    return response.data;
  }
}

export const integrationsRepository = new IntegrationsRepository();
