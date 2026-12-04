import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AxiosResponse } from 'axios';

import type {
  ListActionItemsFilters,
  PaginatedActionItems,
  ActionItemStatusHistory,
  ActionItem
} from './types';

export class ActionItemRepository extends BaseApiClient {
  private readonly basePath = '/action-items';

  constructor() {
    super();
  }

  async list(
    filters: ListActionItemsFilters = {}
  ): Promise<ResponseData<PaginatedActionItems>> {
    const response = await this.get<ResponseData<PaginatedActionItems>>(
      this.basePath,
      { params: filters }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<ActionItem>> {
    const response = await this.get<ResponseData<ActionItem>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async acknowledge(id: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/acknowledge`);
  }

  async complete(id: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/complete`);
  }

  async startCarePlanRenewal(id: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/start-care-plan-renewal`);
  }

  async startTask(id: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/start-task`);
  }

  async completeTask(id: string, notes?: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/complete-task`, { notes });
  }

  async verifyTask(
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
    notes?: string
  ): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/verify`, {
      decision,
      rejectionReason,
      notes
    });
  }

  async reopenTask(id: string): Promise<AxiosResponse> {
    return this.patch(`${this.basePath}/${id}/reopen`);
  }

  async getStatusHistory(
    id: string
  ): Promise<ResponseData<ActionItemStatusHistory[]>> {
    const response = await this.get<ResponseData<ActionItemStatusHistory[]>>(
      `${this.basePath}/${id}/history`
    );
    return response.data;
  }
}

export const actionItemRepository = new ActionItemRepository();
