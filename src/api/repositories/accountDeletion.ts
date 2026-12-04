import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  AccountDeletionState,
  CreateAccountDeletionRequestPayload,
  PublicAppConfig
} from '@api/types/accountDeletion.dto';

import type { AxiosRequestConfig } from 'axios';

const skipAuth = { _skipAuth: true } as AxiosRequestConfig;

export class AccountDeletionRepository extends BaseApiClient {
  private readonly basePath = '/account-deletion-request';

  async getMine(): Promise<ResponseData<AccountDeletionState>> {
    const response = await this.get<ResponseData<AccountDeletionState>>(
      this.basePath
    );
    return response.data;
  }

  async request(
    payload: CreateAccountDeletionRequestPayload
  ): Promise<ResponseData<AccountDeletionState>> {
    const response = await this.post<ResponseData<AccountDeletionState>>(
      this.basePath,
      payload
    );
    return response.data;
  }
}

export class PublicAppConfigRepository extends BaseApiClient {
  private readonly basePath = '/public/app-config';

  /** Unauthenticated: used on sign-in and set-password before a session exists. */
  async getConfig(): Promise<ResponseData<PublicAppConfig>> {
    const response = await this.get<ResponseData<PublicAppConfig>>(
      this.basePath,
      skipAuth
    );
    return response.data;
  }
}

export const accountDeletionRepository = new AccountDeletionRepository();
export const publicAppConfigRepository = new PublicAppConfigRepository();
