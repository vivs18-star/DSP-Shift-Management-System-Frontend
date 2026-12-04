import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  HelpChatLiveSupportResponse,
  HelpChatSendMessageResponse,
  HelpChatSessionDTO,
  HelpChatSessionListItemDTO,
  HelpChatStatusDTO
} from '@api/types/helpChat.dto';

export class HelpChatRepository extends BaseApiClient {
  private readonly basePath = '/help-chat';

  constructor() {
    super();
  }

  async getStatus(): Promise<ResponseData<HelpChatStatusDTO>> {
    const response = await this.get(`${this.basePath}/status`);
    return response.data as ResponseData<HelpChatStatusDTO>;
  }

  async createSession(): Promise<ResponseData<HelpChatSessionDTO>> {
    const response = await this.post(`${this.basePath}/sessions`, {});
    return response.data as ResponseData<HelpChatSessionDTO>;
  }

  async endSession(): Promise<
    ResponseData<{ ended: boolean; sessionId?: string }>
  > {
    const response = await this.post(`${this.basePath}/sessions/end`, {});
    return response.data as ResponseData<{
      ended: boolean;
      sessionId?: string;
    }>;
  }

  async listSessions(): Promise<ResponseData<HelpChatSessionListItemDTO[]>> {
    const response = await this.get(`${this.basePath}/sessions`);
    return response.data as ResponseData<HelpChatSessionListItemDTO[]>;
  }

  async resumeSession(
    sessionId: string
  ): Promise<ResponseData<HelpChatSessionDTO & { resumed?: boolean }>> {
    const response = await this.post(
      `${this.basePath}/sessions/${sessionId}/resume`,
      {}
    );
    return response.data as ResponseData<
      HelpChatSessionDTO & { resumed?: boolean }
    >;
  }

  async getSession(
    sessionId: string
  ): Promise<ResponseData<HelpChatSessionDTO>> {
    const response = await this.get(`${this.basePath}/sessions/${sessionId}`);
    return response.data as ResponseData<HelpChatSessionDTO>;
  }

  async sendMessage(
    sessionId: string,
    payload: { message: string; confirm?: boolean; escalate?: boolean }
  ): Promise<ResponseData<HelpChatSendMessageResponse>> {
    const response = await this.post(
      `${this.basePath}/sessions/${sessionId}/messages`,
      payload
    );
    return response.data as ResponseData<HelpChatSendMessageResponse>;
  }

  async requestLiveSupport(
    sessionId: string,
    payload: { message?: string } = {}
  ): Promise<ResponseData<HelpChatLiveSupportResponse>> {
    const response = await this.post(
      `${this.basePath}/sessions/${sessionId}/live-support`,
      payload
    );
    return response.data as ResponseData<HelpChatLiveSupportResponse>;
  }
}

export const helpChatRepository = new HelpChatRepository();
