import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  AssignReviewQueueItemPayload,
  ListReviewQueueParams,
  ReviewDecisionPayload,
  ReviewQueueItemDetail,
  ReviewQueueListResponse,
  ReviewQueueUserSummary
} from '@api/types/reviewQueue.dto';

export class ReviewQueueRepository extends BaseApiClient {
  private readonly basePath = '/review-queue';

  constructor() {
    super();
  }

  async list(
    params: ListReviewQueueParams
  ): Promise<ResponseData<ReviewQueueListResponse>> {
    const response = await this.get<ResponseData<ReviewQueueListResponse>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<ReviewQueueItemDetail>> {
    const response = await this.get<ResponseData<ReviewQueueItemDetail>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getAssignees(): Promise<ResponseData<ReviewQueueUserSummary[]>> {
    const response = await this.get<ResponseData<ReviewQueueUserSummary[]>>(
      `${this.basePath}/assignees`
    );
    return response.data;
  }

  async approve(
    id: string,
    payload: ReviewDecisionPayload
  ): Promise<ResponseData<ReviewQueueItemDetail>> {
    const response = await this.patch<ResponseData<ReviewQueueItemDetail>>(
      `${this.basePath}/${id}/approve`,
      payload
    );
    return response.data;
  }

  async reject(
    id: string,
    payload: ReviewDecisionPayload
  ): Promise<ResponseData<ReviewQueueItemDetail>> {
    const response = await this.patch<ResponseData<ReviewQueueItemDetail>>(
      `${this.basePath}/${id}/reject`,
      payload
    );
    return response.data;
  }

  async assign(
    id: string,
    payload: AssignReviewQueueItemPayload
  ): Promise<ResponseData<ReviewQueueItemDetail>> {
    const response = await this.patch<ResponseData<ReviewQueueItemDetail>>(
      `${this.basePath}/${id}/assign`,
      payload
    );
    return response.data;
  }
}

export const reviewQueueRepository = new ReviewQueueRepository();
