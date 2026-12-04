import { User } from './user.dto';

export interface LoginResponse {
  success: boolean;
  message?: string;
  data: {
    refreshToken?: string;
    token?: string;
    user?: User;
    requiresOtp?: boolean;
    challengeId?: string;
    permissions?: Record<
      string,
      {
        canView: boolean;
        canCreate: boolean;
        canEdit: boolean;
        canDelete: boolean;
      }
    >;
  };
  role?: string;
}

export interface VerifyLoginOtpPayload {
  challengeId: string;
  otp: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  role?: string;
  type?: string;
}

export interface RefreshTokenResponse {
  success: boolean;
  message?: string;
  data: {
    refreshToken?: string;
    token?: string;
  };
  role?: string;
}

export interface ChangeOwnPasswordPayload {
  current_password: string;
  new_password: string;
}
