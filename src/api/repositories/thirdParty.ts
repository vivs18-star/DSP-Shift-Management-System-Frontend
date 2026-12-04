import { BaseApiClient } from '@api/BaseApiClient';
import { AxiosResponse } from 'axios';

class ThirdPartyRepository extends BaseApiClient {
  constructor() {
    super();
  }

  /** Resolves to the geocoding payload itself; callers supply its shape. */
  async getReverseGeoLocation<T>(
    latitude: string,
    longitude: string
  ): Promise<T> {
    const response = await this.axiosInstance.get(
      'https://api.bigdatacloud.net/data/reverse-geocode-client',
      {
        params: {
          latitude,
          longitude,
          localityLanguage: 'en'
        }
      }
    );
    return response.data;
  }

  async getIpAddress(): Promise<AxiosResponse> {
    const response = await this.axiosInstance.get(
      'https://api.ipify.org?format=json',
      {
        _skipAuth: true
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any
    );
    return response.data;
  }
}

export const thirdPartyRepository = new ThirdPartyRepository();
