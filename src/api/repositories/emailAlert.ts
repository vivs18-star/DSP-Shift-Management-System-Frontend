import { BaseApiClient } from '@api/BaseApiClient';
import { PaginatedData, ResponseData } from '@api/types';
import {
  CreateEmailAlertPayload,
  EmailAlertDeliveryLogDTO,
  EmailAlertDTO,
  EmailAlertRecipientOptionsDTO,
  HardCodedEmailAlertDTO,
  HardCodedEmailAlertDeliveryLogDTO,
  UpdateEmailAlertPayload,
  UpdateHardCodedEmailAlertPayload
} from '@api/types/emailAlert.dto';

export class EmailAlertRepository extends BaseApiClient {
  private readonly basePath = '/email-alerts';

  async getEmailAlerts(
    params?: object
  ): Promise<ResponseData<PaginatedData<EmailAlertDTO>>> {
    const response = await this.get<ResponseData<PaginatedData<EmailAlertDTO>>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getRecipientOptions(): Promise<
    ResponseData<EmailAlertRecipientOptionsDTO>
  > {
    const response = await this.get<
      ResponseData<EmailAlertRecipientOptionsDTO>
    >(`${this.basePath}/recipient-options`);
    return response.data;
  }

  async getEmailAlertDeliveryLogs(
    id: string,
    params?: object
  ): Promise<ResponseData<PaginatedData<EmailAlertDeliveryLogDTO>>> {
    const response = await this.get<
      ResponseData<PaginatedData<EmailAlertDeliveryLogDTO>>
    >(`${this.basePath}/${id}/delivery-logs`, { params });
    return response.data;
  }

  async createEmailAlert(
    data: CreateEmailAlertPayload
  ): Promise<ResponseData<EmailAlertDTO>> {
    const response = await this.post<ResponseData<EmailAlertDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async updateEmailAlert(
    id: string,
    data: UpdateEmailAlertPayload
  ): Promise<ResponseData<EmailAlertDTO>> {
    const response = await this.put<ResponseData<EmailAlertDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async updateEmailAlertStatus(
    id: string,
    isActive: boolean
  ): Promise<ResponseData<EmailAlertDTO>> {
    const response = await this.put<ResponseData<EmailAlertDTO>>(
      `${this.basePath}/${id}/status`,
      { isActive }
    );
    return response.data;
  }

  async deleteEmailAlert(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getHardCodedEmailAlerts(): Promise<
    ResponseData<HardCodedEmailAlertDTO[]>
  > {
    const response = await this.get<ResponseData<HardCodedEmailAlertDTO[]>>(
      `${this.basePath}/hard-coded`
    );
    return response.data;
  }

  async updateHardCodedEmailAlert(
    key: string,
    data: UpdateHardCodedEmailAlertPayload
  ): Promise<ResponseData<HardCodedEmailAlertDTO>> {
    const response = await this.put<ResponseData<HardCodedEmailAlertDTO>>(
      `${this.basePath}/hard-coded/${key}`,
      data
    );
    return response.data;
  }

  async getHardCodedEmailAlertDeliveryLogs(
    key: string,
    params?: object
  ): Promise<ResponseData<PaginatedData<HardCodedEmailAlertDeliveryLogDTO>>> {
    const response = await this.get<
      ResponseData<PaginatedData<HardCodedEmailAlertDeliveryLogDTO>>
    >(`${this.basePath}/hard-coded/${key}/delivery-logs`, { params });
    return response.data;
  }

  async resendHardCodedEmailAlertLog(
    key: string,
    logId: string
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/hard-coded/${key}/delivery-logs/${logId}/resend`
    );
    return response.data;
  }

  async resendHardCodedEmailAlertBatch(
    key: string,
    batchId: string
  ): Promise<ResponseData<{ triggerBatchId: string }>> {
    const response = await this.post<ResponseData<{ triggerBatchId: string }>>(
      `${this.basePath}/hard-coded/${key}/trigger-batches/${batchId}/resend`
    );
    return response.data;
  }
}

export const emailAlertRepository = new EmailAlertRepository();
