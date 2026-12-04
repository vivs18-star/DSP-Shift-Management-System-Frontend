import { BaseApiClient } from '@api/BaseApiClient';
import { parseContentDispositionFilename } from '@api/utils/contentDisposition';

import type {
  AssignSupportTicketPayload,
  CreateSupportTicketPayload,
  ListSupportTicketsParams,
  SupportTicketAttachment,
  SupportTicketAssignee,
  SupportTicketDetail,
  SupportTicketHelpChatTranscript,
  SupportTicketInternalNote,
  SupportTicketListResponse,
  SupportTicketMessage,
  UpdateSupportTicketPayload
} from '@api/types/supportTickets.dto';

export type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class SupportTicketsRepository extends BaseApiClient {
  private readonly basePath = '/support-tickets';

  async list(params: ListSupportTicketsParams = {}) {
    const response = await this.get<ApiEnvelope<SupportTicketListResponse>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getById(id: string) {
    const response = await this.get<ApiEnvelope<SupportTicketDetail>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getHelpChatTranscript(id: string) {
    const response = await this.get<
      ApiEnvelope<SupportTicketHelpChatTranscript>
    >(`${this.basePath}/${id}/help-chat`);
    return response.data;
  }

  async create(payload: CreateSupportTicketPayload) {
    const response = await this.post<ApiEnvelope<SupportTicketDetail>>(
      this.basePath,
      payload
    );
    return response.data;
  }

  async update(id: string, payload: UpdateSupportTicketPayload) {
    const response = await this.patch<ApiEnvelope<SupportTicketDetail>>(
      `${this.basePath}/${id}`,
      payload
    );
    return response.data;
  }

  async assign(id: string, payload: AssignSupportTicketPayload) {
    const response = await this.patch<ApiEnvelope<SupportTicketDetail>>(
      `${this.basePath}/${id}/assign`,
      payload
    );
    return response.data;
  }

  async claim(id: string) {
    const response = await this.post<ApiEnvelope<SupportTicketDetail>>(
      `${this.basePath}/${id}/claim`
    );
    return response.data;
  }

  async addMessage(id: string, body: string) {
    const response = await this.post<ApiEnvelope<SupportTicketMessage>>(
      `${this.basePath}/${id}/messages`,
      { body }
    );
    return response.data;
  }

  async addInternalNote(id: string, body: string) {
    const response = await this.post<ApiEnvelope<SupportTicketInternalNote>>(
      `${this.basePath}/${id}/internal-notes`,
      { body }
    );
    return response.data;
  }

  async uploadAttachments(
    id: string,
    files: File[],
    options?: { messageId?: string; internalNoteId?: string }
  ) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (options?.messageId) {
      formData.append('messageId', options.messageId);
    }
    if (options?.internalNoteId) {
      formData.append('internalNoteId', options.internalNoteId);
    }
    const response = await this.post<ApiEnvelope<SupportTicketAttachment[]>>(
      `${this.basePath}/${id}/attachments`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );
    return response.data;
  }

  async removeAttachment(id: string, attachmentId: string) {
    const response = await this.delete<ApiEnvelope<SupportTicketDetail>>(
      `${this.basePath}/${id}/attachments/${attachmentId}`
    );
    return response.data;
  }

  /**
   * Ticket-scoped binary download. Authorized by ticket access rather than the
   * FILES module, so requesters can read their own attachments.
   */
  async downloadAttachmentToBlob(
    id: string,
    attachmentId: string
  ): Promise<{ blob: Blob; filename: string }> {
    const response = await this.getInstance().get<Blob>(
      `${this.basePath}/${id}/attachments/${attachmentId}/download`,
      { responseType: 'blob' }
    );
    return {
      blob: response.data,
      filename: parseContentDispositionFilename(
        response.headers['content-disposition']
      )
    };
  }

  async getAssignees() {
    const response = await this.get<ApiEnvelope<SupportTicketAssignee[]>>(
      `${this.basePath}/assignees`
    );
    return response.data;
  }

  async getRequesters() {
    const response = await this.get<ApiEnvelope<SupportTicketAssignee[]>>(
      `${this.basePath}/requesters`
    );
    return response.data;
  }
}

export const supportTicketsRepository = new SupportTicketsRepository();
