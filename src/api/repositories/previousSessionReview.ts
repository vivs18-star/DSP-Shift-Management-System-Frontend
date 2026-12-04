import { BaseApiClient } from '@api/BaseApiClient';
import { AxiosResponse } from 'axios';

export class PreviousSessionReviewRepository extends BaseApiClient {
  private readonly basePath = '/visit';

  async getPreviousSessionReview(visitId: string): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/${visitId}/previous-session-review`);
  }
}

export const previousSessionReviewRepository =
  new PreviousSessionReviewRepository();
