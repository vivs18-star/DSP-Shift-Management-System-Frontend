import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  AnnouncementCommentDTO,
  AnnouncementDashboardSummaryResponse,
  AnnouncementDetailDTO,
  AnnouncementEngagementDTO,
  AnnouncementListParams,
  AnnouncementListResponse,
  AnnouncementMyDTO,
  AnnouncementPendingAcknowledgementDTO,
  AnnouncementReactionEmoji,
  AnnouncementReactionListsDTO,
  AnnouncementViewerListsDTO,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload
} from '@api/types/announcement.dto';
import axios from 'axios';

const MY_ANNOUNCEMENTS_TIMEOUT_MS = 15_000;

export class AnnouncementRepository extends BaseApiClient {
  private readonly basePath = '/announcements';

  constructor() {
    super();
  }

  async create(
    data: CreateAnnouncementPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async list(
    params?: AnnouncementListParams
  ): Promise<ResponseData<AnnouncementListResponse>> {
    const response = await this.get<ResponseData<AnnouncementListResponse>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<AnnouncementDetailDTO>> {
    const response = await this.get<ResponseData<AnnouncementDetailDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async update(
    id: string,
    data: UpdateAnnouncementPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.patch<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async remove(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getViewers(
    id: string
  ): Promise<ResponseData<AnnouncementViewerListsDTO>> {
    const response = await this.get<ResponseData<AnnouncementViewerListsDTO>>(
      `${this.basePath}/${id}/viewers`
    );
    return response.data;
  }

  async getReactions(
    id: string
  ): Promise<ResponseData<AnnouncementReactionListsDTO>> {
    const response = await this.get<ResponseData<AnnouncementReactionListsDTO>>(
      `${this.basePath}/${id}/reactions`
    );
    return response.data;
  }

  async getDashboardSummary(
    limit = 5
  ): Promise<ResponseData<AnnouncementDashboardSummaryResponse>> {
    const response = await this.get<
      ResponseData<AnnouncementDashboardSummaryResponse>
    >(`${this.basePath}/dashboard-summary`, { params: { limit } });
    return response.data;
  }

  async getEngagement(
    id: string
  ): Promise<ResponseData<AnnouncementEngagementDTO>> {
    const response = await this.get<ResponseData<AnnouncementEngagementDTO>>(
      `${this.basePath}/${id}/engagement`
    );
    return response.data;
  }

  async listComments(
    id: string
  ): Promise<ResponseData<AnnouncementCommentDTO[]>> {
    const response = await this.get<ResponseData<AnnouncementCommentDTO[]>>(
      `${this.basePath}/${id}/comments`
    );
    return response.data;
  }

  async addComment(
    id: string,
    body: string
  ): Promise<ResponseData<AnnouncementCommentDTO>> {
    const response = await this.post<ResponseData<AnnouncementCommentDTO>>(
      `${this.basePath}/${id}/comments`,
      { body }
    );
    return response.data;
  }

  /** DSP/end-user feed — targeted + org-wide announcements for the current user. */
  async listForMe(): Promise<ResponseData<AnnouncementMyDTO[]>> {
    const response = await this.get<ResponseData<AnnouncementMyDTO[]>>(
      `${this.basePath}/me`,
      // Bounded so the DSP dashboard card leaves its skeleton on a hung request.
      { timeout: MY_ANNOUNCEMENTS_TIMEOUT_MS }
    );
    return response.data;
  }

  async listPendingAcknowledgements(): Promise<
    ResponseData<AnnouncementPendingAcknowledgementDTO[]>
  > {
    try {
      const response = await this.get<
        ResponseData<AnnouncementPendingAcknowledgementDTO[]>
      >(`${this.basePath}/me/pending-acknowledgements`);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return this.listPendingAcknowledgementsFromFeed();
      }
      throw error;
    }
  }

  /** Fallback when the dedicated endpoint is unavailable (older API build). */
  private async listPendingAcknowledgementsFromFeed(): Promise<
    ResponseData<AnnouncementPendingAcknowledgementDTO[]>
  > {
    const feed = await this.listForMe();
    const pending = (feed.data ?? []).filter(
      (row) => row.requireAcknowledgement && !row.acknowledgedAt
    );
    return {
      success: true,
      message:
        pending.length > 0
          ? 'Pending acknowledgements retrieved successfully'
          : 'No announcements require acknowledgement',
      data: pending.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        priority: row.priority,
        imageFileId: row.imageFileId ?? null,
        imageUrl: row.imageUrl ?? null,
        createdAt: row.createdAt
      }))
    };
  }

  async acknowledge(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}/acknowledge`
    );
    return response.data;
  }

  async react(
    id: string,
    emoji: AnnouncementReactionEmoji
  ): Promise<ResponseData<{ id: string; emoji: AnnouncementReactionEmoji }>> {
    const response = await this.post<
      ResponseData<{ id: string; emoji: AnnouncementReactionEmoji }>
    >(`${this.basePath}/${id}/react`, { emoji });
    return response.data;
  }

  async removeReaction(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}/react`
    );
    return response.data;
  }

  async markOpened(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}/open`
    );
    return response.data;
  }

  async downloadImageToBlob(id: string): Promise<Blob> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/${id}/image`,
      { responseType: 'blob' }
    );
    const blob = res.data;
    if (!(blob instanceof Blob)) {
      throw new Error('Invalid announcement image response');
    }
    if (blob.type?.includes('json') || blob.type?.includes('text/plain')) {
      throw new Error('Could not download announcement image');
    }
    return blob;
  }
}

export const announcementRepository = new AnnouncementRepository();
