import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { AuditLogDTO } from '@api/types/auditLog.dto';

export interface AuditLogResponse {
  rows: AuditLogDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export class AuditLogRepository extends BaseApiClient {
  private readonly basePath = '/audit-logs';

  constructor() {
    super();
  }

  async getAll(params?: object): Promise<ResponseData<AuditLogResponse>> {
    const response = await this.get<ResponseData<AuditLogResponse>>(
      this.basePath,
      {
        params: {
          ...params
        }
      }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<AuditLogDTO>> {
    const response = await this.get<ResponseData<AuditLogDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }
}

export const auditLogRepository = new AuditLogRepository();
