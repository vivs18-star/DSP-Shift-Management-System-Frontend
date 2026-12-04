import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type { AxiosRequestConfig } from 'axios';

export type DspMatchOfferPeek = {
  matchCount: number;
};

export type DspMatchOfferResponse = {
  accepted: boolean;
};

const skipAuth = { _skipAuth: true } as AxiosRequestConfig;

class DspMatchOfferRepository extends BaseApiClient {
  private readonly basePath = '/dsp-match-offer';

  async peek(token: string): Promise<ResponseData<DspMatchOfferPeek>> {
    const response = await this.get<ResponseData<DspMatchOfferPeek>>(
      `${this.basePath}/${encodeURIComponent(token)}`,
      skipAuth
    );
    return response.data;
  }

  async respond(
    token: string,
    choice: 'yes' | 'no'
  ): Promise<ResponseData<DspMatchOfferResponse>> {
    const response = await this.post<ResponseData<DspMatchOfferResponse>>(
      `${this.basePath}/${encodeURIComponent(token)}`,
      { choice },
      skipAuth
    );
    return response.data;
  }
}

export const dspMatchOfferRepository = new DspMatchOfferRepository();
