import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  ChangeOwnPasswordPayload,
  LoginCredentials,
  LoginResponse,
  RefreshTokenResponse,
  VerifyLoginOtpPayload
} from '@api/types/auth.dto';

export class AuthRepository extends BaseApiClient {
  private readonly basePath = '/auth';

  constructor() {
    super();
  }

  async login(credentials: LoginCredentials) {
    const data = credentials;
    const response = await this.post<LoginResponse>(
      `${this.basePath}/login`,
      data
    );
    return response;
  }

  async validateToken(params: { token: string | null }) {
    return this.get<ResponseData<{ isValid: boolean }>>(
      `${this.basePath}/validate-token`,
      { params }
    );
  }

  async validateInviteToken(params: { token: string }) {
    return this.get<ResponseData<{ isValid: boolean }>>(
      `${this.basePath}/validate-invite-token`,
      { params }
    );
  }

  async setPassword(data: { token: string; new_password: string }) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/set-password`,
      data
    );
  }

  async resetPassword(data: { token: string; new_password: string }) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/reset-password`,
      data
    );
  }

  async verifyOTP(data: { email: string; otp: string }) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/verify-otp`,
      data
    );
  }

  async verifyLoginOtp(data: VerifyLoginOtpPayload) {
    return this.post<LoginResponse>(`${this.basePath}/verify-login-otp`, data);
  }

  async forgotPassword(data: { email: string }) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/forgot-password`,
      data
    );
  }

  async refreshToken(data: { refreshToken?: string }) {
    return this.post<RefreshTokenResponse>(
      `${this.basePath}/refresh-token`,
      data
    );
  }

  async getMyPermissions() {
    return this.get<
      ResponseData<
        Record<
          string,
          {
            canView: boolean;
            canCreate: boolean;
            canEdit: boolean;
            canDelete: boolean;
          }
        >
      >
    >(`${this.basePath}/me/permissions`);
  }

  async changePassword(data: { new_password: string }) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/change-password`,
      data
    );
  }

  async changeOwnPassword(data: ChangeOwnPasswordPayload) {
    return this.post<ResponseData<unknown>>(
      `${this.basePath}/me/change-password`,
      data
    );
  }
}

export const authRepository = new AuthRepository();
