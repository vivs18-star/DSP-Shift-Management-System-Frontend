import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  OfflineClockEventDTO,
  OfflineClockEventListParams
} from '@api/types/offlineClock.dto';

export class OfflineClockRepository extends BaseApiClient {
  private readonly basePath = '/offline-clock';

  /** Reviewers (admin / care coordinator) see the whole org; newest first, max 500. */
  async listEvents(
    params: OfflineClockEventListParams = {}
  ): Promise<ResponseData<OfflineClockEventDTO[]>> {
    const response = await this.get<ResponseData<OfflineClockEventDTO[]>>(
      `${this.basePath}/events`,
      {
        params: {
          ...(params.status ? { status: params.status } : {}),
          ...(params.dspId ? { dspId: params.dspId } : {}),
          ...(params.visitId ? { visitId: params.visitId } : {})
        }
      }
    );
    return response.data;
  }
}

export const offlineClockRepository = new OfflineClockRepository();
