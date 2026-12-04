import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CreateEmergencyPlanPayload,
  EmergencyPlanDTO,
  UpdateEmergencyPlanPayload
} from '@api/types/emergencyPlan.dto';
import { AxiosResponse } from 'axios';

export class EmergencyPlanRepository extends BaseApiClient {
  private readonly basePath = '/emergency-plans';

  async list(
    clientId?: string
  ): Promise<AxiosResponse<ResponseData<EmergencyPlanDTO[]>>> {
    return this.get(this.basePath, {
      params: clientId ? { clientId } : undefined
    });
  }

  async getById(
    id: string
  ): Promise<AxiosResponse<ResponseData<EmergencyPlanDTO>>> {
    return this.get(`${this.basePath}/${id}`);
  }

  async create(
    payload: CreateEmergencyPlanPayload
  ): Promise<AxiosResponse<ResponseData<EmergencyPlanDTO>>> {
    return this.post(this.basePath, payload);
  }

  async update(
    id: string,
    payload: UpdateEmergencyPlanPayload
  ): Promise<AxiosResponse<ResponseData<EmergencyPlanDTO>>> {
    return this.patch(`${this.basePath}/${id}`, payload);
  }

  async remove(
    id: string
  ): Promise<AxiosResponse<ResponseData<{ id: string }>>> {
    return this.delete(`${this.basePath}/${id}`);
  }
}

export const emergencyPlanRepository = new EmergencyPlanRepository();
