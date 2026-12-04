import { developerPortalTokenStorage } from '@api/developerPortalTokenStorage';
import { DEVELOPER_PORTAL_API_PATH } from '@constant/developerPortal';
import { BASE_URL } from '@constant/index';
import axios, { type AxiosInstance } from 'axios';

import type {
  DeveloperPortalLoginPayload,
  DeveloperPortalLoginResult,
  DeveloperPortalRegisterPayload,
  DeveloperPortalRegisterResult,
  DeveloperPortalSession,
  PortalEnvelope,
  PortalRole,
  PortalUser,
  PortalUsersFilters,
  PortalUserStatus
} from '@api/types/developerPortal.dto';

/**
 * Developer Portal API client.
 *
 * Uses its own axios instance on purpose: the shared `BaseApiClient` attaches
 * the DSP/Admin token and refreshes/redirects on 401, neither of which applies
 * to portal sessions (separate token, no refresh token in P1).
 */
export const createDeveloperPortalHttp = (
  baseURL = `${BASE_URL}/api${DEVELOPER_PORTAL_API_PATH}`
): AxiosInstance => {
  const instance = axios.create({ baseURL });

  instance.interceptors.request.use(async (request) => {
    const token = await developerPortalTokenStorage.getAccessToken();
    if (token) {
      request.headers.Authorization = `Bearer ${token}`;
    }
    return request;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      const url: string = error?.config?.url ?? '';
      // An expired/revoked portal session: drop the token so guards send the
      // user back to the portal login. Login itself answers 401 for bad creds.
      if (error?.response?.status === 401 && !url.includes('/auth/login')) {
        developerPortalTokenStorage.clear();
      }
      return Promise.reject(error);
    }
  );

  return instance;
};

export class DeveloperPortalRepository {
  private readonly http: AxiosInstance;

  constructor(http: AxiosInstance = createDeveloperPortalHttp()) {
    this.http = http;
  }

  async register(
    payload: DeveloperPortalRegisterPayload
  ): Promise<PortalEnvelope<DeveloperPortalRegisterResult>> {
    const response = await this.http.post<
      PortalEnvelope<DeveloperPortalRegisterResult>
    >('/auth/register', payload);
    return response.data;
  }

  async login(
    payload: DeveloperPortalLoginPayload
  ): Promise<PortalEnvelope<DeveloperPortalLoginResult>> {
    const response = await this.http.post<
      PortalEnvelope<DeveloperPortalLoginResult>
    >('/auth/login', payload);
    return response.data;
  }

  async me(): Promise<PortalEnvelope<DeveloperPortalSession>> {
    const response =
      await this.http.get<PortalEnvelope<DeveloperPortalSession>>('/auth/me');
    return response.data;
  }

  async listTeam(): Promise<PortalEnvelope<PortalUser[]>> {
    const response = await this.http.get<PortalEnvelope<PortalUser[]>>('/team');
    return response.data;
  }

  async changeTeamMemberRole(
    id: string,
    role: PortalRole
  ): Promise<PortalEnvelope<PortalUser>> {
    const response = await this.http.patch<PortalEnvelope<PortalUser>>(
      `/team/${encodeURIComponent(id)}/role`,
      { role }
    );
    return response.data;
  }

  async adminListUsers(
    filters: PortalUsersFilters = {}
  ): Promise<PortalEnvelope<PortalUser[]>> {
    const params: Record<string, string> = {};
    if (filters.orgId) params.orgId = filters.orgId;
    if (filters.status) params.status = filters.status;
    const response = await this.http.get<PortalEnvelope<PortalUser[]>>(
      '/admin/users',
      { params }
    );
    return response.data;
  }

  async adminSetUserStatus(
    id: string,
    status: Extract<PortalUserStatus, 'ENABLED' | 'DISABLED'>
  ): Promise<PortalEnvelope<PortalUser>> {
    const response = await this.http.patch<PortalEnvelope<PortalUser>>(
      `/admin/users/${encodeURIComponent(id)}/status`,
      { status }
    );
    return response.data;
  }

  async adminSetUserRole(
    id: string,
    role: PortalRole
  ): Promise<PortalEnvelope<PortalUser>> {
    const response = await this.http.patch<PortalEnvelope<PortalUser>>(
      `/admin/users/${encodeURIComponent(id)}/role`,
      { role }
    );
    return response.data;
  }
}

export const developerPortalRepository = new DeveloperPortalRepository();
