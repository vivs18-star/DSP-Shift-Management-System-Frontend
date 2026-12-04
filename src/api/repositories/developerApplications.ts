import { BaseApiClient } from '@api/BaseApiClient';

import type {
  CreateDeveloperApplicationPayload,
  DeveloperApplication,
  DeveloperApplicationCredential,
  DeveloperApplicationDetail,
  DeveloperApplicationsEnvelope,
  IssuedSandboxCredential
} from '@api/types/developerApplications.dto';

export class DeveloperApplicationsRepository extends BaseApiClient {
  private readonly basePath = '/developer-applications';

  async list() {
    const response = await this.get<
      DeveloperApplicationsEnvelope<DeveloperApplication[]>
    >(this.basePath);
    return response.data;
  }

  async getById(id: string) {
    const response = await this.get<
      DeveloperApplicationsEnvelope<DeveloperApplicationDetail>
    >(`${this.basePath}/${id}`);
    return response.data;
  }

  async create(payload: CreateDeveloperApplicationPayload) {
    const response = await this.post<
      DeveloperApplicationsEnvelope<DeveloperApplication>
    >(this.basePath, payload);
    return response.data;
  }

  /** Returns the API key once. Only one active Sandbox credential per application. */
  async issueSandboxCredential(id: string) {
    const response = await this.post<
      DeveloperApplicationsEnvelope<IssuedSandboxCredential>
    >(`${this.basePath}/${id}/credentials/sandbox`);
    return response.data;
  }

  /** Revokes the current key immediately and returns a new key once. */
  async rotateSandboxCredential(id: string) {
    const response = await this.post<
      DeveloperApplicationsEnvelope<IssuedSandboxCredential>
    >(`${this.basePath}/${id}/credentials/sandbox/rotate`);
    return response.data;
  }

  async revokeSandboxCredential(id: string) {
    const response = await this.post<
      DeveloperApplicationsEnvelope<DeveloperApplicationCredential>
    >(`${this.basePath}/${id}/credentials/sandbox/revoke`);
    return response.data;
  }
}

export const developerApplicationsRepository =
  new DeveloperApplicationsRepository();
