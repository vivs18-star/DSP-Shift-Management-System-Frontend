import { BaseApiClient } from '@api/BaseApiClient';
import { AxiosResponse } from 'axios';

import type {
  HandoffAcknowledgeResponseDTO,
  HandoffRecapDTO
} from '@api/types/handoff.dto';

export class HandoffRepository extends BaseApiClient {
  private readonly basePath = '/visit';

  constructor() {
    super();
  }

  async getHandoff(visitId: string): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/${visitId}/handoff`);
  }

  async acknowledgeHandoff(visitId: string): Promise<AxiosResponse> {
    return this.post(`${this.basePath}/${visitId}/handoff/acknowledge`);
  }
}

export const handoffRepository = new HandoffRepository();

export type { HandoffRecapDTO, HandoffAcknowledgeResponseDTO };
