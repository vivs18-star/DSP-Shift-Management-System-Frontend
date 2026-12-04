import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import type {
  CareChangeEventEngagementDTO,
  ClientCareChangeEventDTO,
  PendingCareChangeAcknowledgementDTO
} from '@api/types/careChangeAcknowledgement.dto';

export class CareChangeAcknowledgementRepository extends BaseApiClient {
  private readonly basePath = '/care-change-acknowledgements';

  async listPending(
    clientId?: string
  ): Promise<ResponseData<PendingCareChangeAcknowledgementDTO[]>> {
    const response = await this.get<
      ResponseData<PendingCareChangeAcknowledgementDTO[]>
    >(`${this.basePath}/me/pending`, {
      params: clientId ? { clientId } : undefined
    });
    return response.data;
  }

  async acknowledge(
    eventId: string,
    visitId?: string
  ): Promise<ResponseData<{ eventId: string; acknowledgementId: string }>> {
    const response = await this.post<
      ResponseData<{ eventId: string; acknowledgementId: string }>
    >(
      `${this.basePath}/${eventId}/acknowledge`,
      {},
      { params: visitId ? { visitId } : undefined }
    );
    return response.data;
  }

  async listClientEvents(
    clientId: string
  ): Promise<ResponseData<ClientCareChangeEventDTO[]>> {
    const response = await this.get<
      ResponseData<ClientCareChangeEventDTO[]>
    >(`/clients/${clientId}/care-change-events`);
    return response.data;
  }

  async getEngagement(
    eventId: string
  ): Promise<ResponseData<CareChangeEventEngagementDTO>> {
    const response = await this.get<
      ResponseData<CareChangeEventEngagementDTO>
    >(`/care-change-events/${eventId}/engagement`);
    return response.data;
  }
}

export const careChangeAcknowledgementRepository =
  new CareChangeAcknowledgementRepository();
