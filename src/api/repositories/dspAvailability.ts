import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  DspAvailabilityDTO,
  UpsertDspAvailabilityPayload
} from '@api/types/dspAvailability.dto';

export class DspAvailabilityRepository extends BaseApiClient {
  private readonly basePath = '/dsp-availability';

  constructor() {
    super();
  }

  async upsert(
    payload: UpsertDspAvailabilityPayload
  ): Promise<ResponseData<DspAvailabilityDTO>> {
    const res = await this.post(this.basePath, payload);
    return res.data as ResponseData<DspAvailabilityDTO>;
  }

  async getByDspId(
    dspId: string
  ): Promise<ResponseData<DspAvailabilityDTO | null>> {
    const res = await this.get(`${this.basePath}/by-dsp/${dspId}`);
    return res.data as ResponseData<DspAvailabilityDTO | null>;
  }

  async getConfiguredDspIds(): Promise<ResponseData<string[]>> {
    const res = await this.get(`${this.basePath}/configured-dsp-ids`);
    return res.data as ResponseData<string[]>;
  }
}

export const dspAvailabilityRepository = new DspAvailabilityRepository();
