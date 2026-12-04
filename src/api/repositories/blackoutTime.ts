import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  BlackoutCheckResult,
  BlackoutExceptionRequestDTO,
  BlackoutTimeDTO,
  BlackoutTimeWritePayload
} from '@api/types/blackoutTime.dto';

class BlackoutTimeRepository extends BaseApiClient {
  private readonly basePath = '/blackout-times';

  async list(): Promise<BlackoutTimeDTO[]> {
    const res = await this.get(this.basePath);
    return (res.data as ResponseData<BlackoutTimeDTO[]>).data;
  }

  async create(payload: BlackoutTimeWritePayload): Promise<BlackoutTimeDTO> {
    const res = await this.post(this.basePath, payload);
    return (res.data as ResponseData<BlackoutTimeDTO>).data;
  }

  async update(
    id: string,
    payload: Partial<BlackoutTimeWritePayload>
  ): Promise<BlackoutTimeDTO> {
    const res = await this.patch(`${this.basePath}/${id}`, payload);
    return (res.data as ResponseData<BlackoutTimeDTO>).data;
  }

  async remove(id: string): Promise<{ id: string }> {
    const res = await this.delete(`${this.basePath}/${id}`);
    return (res.data as ResponseData<{ id: string }>).data;
  }

  async check(clientId: string, at?: string): Promise<BlackoutCheckResult> {
    const res = await this.post(`${this.basePath}/check`, {
      clientId,
      ...(at ? { at } : {})
    });
    return (res.data as ResponseData<BlackoutCheckResult>).data;
  }

  async requestException(payload: {
    blackoutId: string;
    clientId: string;
    explanation: string;
  }): Promise<{ id: string; status: string }> {
    const res = await this.post(`${this.basePath}/exceptions`, payload);
    return (res.data as ResponseData<{ id: string; status: string }>).data;
  }

  async listPendingExceptions(): Promise<BlackoutExceptionRequestDTO[]> {
    const res = await this.get(`${this.basePath}/exceptions/pending`);
    return (res.data as ResponseData<BlackoutExceptionRequestDTO[]>).data;
  }

  async approveException(id: string): Promise<{ id: string; status: string }> {
    const res = await this.post(`${this.basePath}/exceptions/${id}/approve`);
    return (res.data as ResponseData<{ id: string; status: string }>).data;
  }

  async denyException(
    id: string,
    denialReason: string
  ): Promise<{ id: string; status: string }> {
    const res = await this.post(`${this.basePath}/exceptions/${id}/deny`, {
      denialReason
    });
    return (res.data as ResponseData<{ id: string; status: string }>).data;
  }

  async getResolveDetails(token: string): Promise<BlackoutExceptionRequestDTO> {
    const res = await this.get(`${this.basePath}/exceptions/resolve/${token}`);
    return (res.data as ResponseData<BlackoutExceptionRequestDTO>).data;
  }

  async approveByToken(token: string): Promise<{ id: string; status: string }> {
    const res = await this.post(
      `${this.basePath}/exceptions/resolve/${token}/approve`
    );
    return (res.data as ResponseData<{ id: string; status: string }>).data;
  }

  async denyByToken(
    token: string,
    denialReason: string
  ): Promise<{ id: string; status: string }> {
    const res = await this.post(
      `${this.basePath}/exceptions/resolve/${token}/deny`,
      { denialReason }
    );
    return (res.data as ResponseData<{ id: string; status: string }>).data;
  }
}

export const blackoutTimeRepository = new BlackoutTimeRepository();
