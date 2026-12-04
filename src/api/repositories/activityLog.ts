import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { ActivityLogDTO } from '@api/types/activityLog.dto';

export interface ActivityLogResponse {
  rows: ActivityLogDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export class ActivityLogRepository extends BaseApiClient {
  private readonly basePath = '/activity-logs';

  constructor() {
    super();
  }

  async getAll(params?: object): Promise<ResponseData<ActivityLogResponse>> {
    const response = await this.get<ResponseData<ActivityLogResponse>>(
      this.basePath,
      {
        params: {
          ...params
        }
      }
    );

    return response.data;
  }

  async getById(id: string): Promise<ResponseData<ActivityLogDTO>> {
    const response = await this.get<ResponseData<ActivityLogDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }
}

export const activityLogRepository = new ActivityLogRepository();
