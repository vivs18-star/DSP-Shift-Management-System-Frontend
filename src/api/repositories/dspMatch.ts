import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

export type DspMatchMode = 'NORMAL' | 'EMERGENCY';

export type DspMatchSourceType = 'DSP' | 'POTENTIAL_DSP';

export type SearchDspMatchPayload = {
  mode: DspMatchMode;
  address: string;
  clientId?: string;
  county?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
};

export type DspMatchResultItem = {
  sourceType: DspMatchSourceType;
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  county: string | null;
  state: string | null;
  distanceMiles: number | null;
  distanceLabel: string | null;
  acceptingNewClients: boolean | null;
  emergencyShiftCoverage: boolean;
  matchedCriteria: string[];
};

export type DspMatchSearchResponse = {
  mode: DspMatchMode;
  address: string;
  county: string | null;
  state?: string | null;
  latitude: number;
  longitude: number;
  clientId: string | null;
  results: DspMatchResultItem[];
};

class DspMatchRepository extends BaseApiClient {
  private readonly basePath = '/dsp-match';

  async search(
    payload: SearchDspMatchPayload
  ): Promise<ResponseData<DspMatchSearchResponse>> {
    const response = await this.post<ResponseData<DspMatchSearchResponse>>(
      `${this.basePath}/search`,
      payload
    );
    return response.data;
  }
}

export const dspMatchRepository = new DspMatchRepository();
