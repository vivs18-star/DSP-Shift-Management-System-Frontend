import { BaseApiClient } from '@api/BaseApiClient';

export type LocationCountry = {
  id: string;
  name: string;
  code: string;
};

export type LocationState = {
  id: string;
  name: string;
  code: string;
  countryId: string;
};

export type LocationCounty = {
  id: string;
  name: string;
  stateId: string;
};

export type LocationCity = {
  id: string;
  name: string;
  stateId: string;
};

export type LocationCityListResponse = {
  items: LocationCity[];
  total: number;
  limit: number;
  offset: number;
};

type ApiEnvelope<T> = {
  data: T;
  message?: string;
  success?: boolean;
};

class LocationsRepository extends BaseApiClient {
  async getCountries() {
    const response = await this.get<ApiEnvelope<LocationCountry[]>>(
      '/locations/countries'
    );
    return response.data;
  }

  async getStates(countryId: string) {
    const response = await this.get<ApiEnvelope<LocationState[]>>(
      '/locations/states',
      { params: { countryId } }
    );
    return response.data;
  }

  async getCounties(stateId: string) {
    const response = await this.get<ApiEnvelope<LocationCounty[]>>(
      '/locations/counties',
      { params: { stateId } }
    );
    return response.data;
  }

  async getCities(params: {
    stateId: string;
    search?: string;
    includeNames?: string[];
    limit?: number;
    offset?: number;
  }) {
    const response = await this.get<ApiEnvelope<LocationCityListResponse>>(
      '/locations/cities',
      {
        params: {
          stateId: params.stateId,
          search: params.search?.trim() || undefined,
          includeNames: params.includeNames?.length
            ? params.includeNames.join(',')
            : undefined,
          limit: params.limit,
          offset: params.offset
        }
      }
    );
    return response.data;
  }

  async inferState(params: { counties?: string[]; cities?: string[] }) {
    const response = await this.get<ApiEnvelope<LocationState | null>>(
      '/locations/infer-state',
      {
        params: {
          counties: params.counties?.length
            ? params.counties.join(',')
            : undefined,
          cities: params.cities?.length ? params.cities.join(',') : undefined
        }
      }
    );
    return response.data;
  }
}

export const locationsRepository = new LocationsRepository();
