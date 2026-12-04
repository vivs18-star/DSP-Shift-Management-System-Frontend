import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData, PaginatedData } from '@api/types';
import {
  DisplayPreferencesDTO,
  NotificationPreferencesDTO,
  SelfProfileDTO,
  CompleteWelcomePreferencesDTO,
  UpdateCommunicationPreferencesDTO,
  UpdateDisplayPreferencesDTO,
  UpdateLanguagePreferenceDTO,
  UpdateSecuritySettingsDTO,
  UpdateSelfProfileDTO,
  User
} from '@api/types/user.dto';

import {
  AssignClientDTOType,
  CreateUserSchemaType,
  InviteUserSchemaType
} from '@/types';

import type {
  CareAvailabilityDTO,
  UpdateCareAvailabilityDTO
} from '@features/care-availability/careAvailabilityTypes';

/** Upper bound for `GET /user/me` (route guard role hydration, header). */
const MY_PROFILE_TIMEOUT_MS = 15_000;

export type DspChatAdminContact = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: { name: string; slug: string } | null;
  isInvitingAdmin?: boolean;
};

export class UserRepository extends BaseApiClient {
  private readonly basePath = '/user';

  constructor() {
    super();
  }

  async createUser(
    data: CreateUserSchemaType
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/create`,
      data
    );
    return response.data;
  }

  async inviteUser(
    data: InviteUserSchemaType
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      `${this.basePath}/invite`,
      data
    );
    return response.data;
  }

  async updateUser(
    id: string,
    data: Partial<CreateUserSchemaType>
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.put<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async deleteUser(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async reinviteUser(id: string): Promise<
    ResponseData<{
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      inviteSentAt: string;
      inviteExpiresAt: string;
    }>
  > {
    const response = await this.post<
      ResponseData<{
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        inviteSentAt: string;
        inviteExpiresAt: string;
      }>
    >(`${this.basePath}/reinvite/${id}`);
    return response.data;
  }

  async getUserList<T = unknown>(
    params: object
  ): Promise<ResponseData<PaginatedData<T>>> {
    const response = await this.get<ResponseData<PaginatedData<T>>>(
      `${this.basePath}`,
      { params }
    );
    return response.data;
  }

  async getMyProfile(): Promise<ResponseData<SelfProfileDTO>> {
    const response = await this.get<ResponseData<SelfProfileDTO>>(
      `${this.basePath}/me`,
      // Bounded: the route guard waits on this profile before deciding access,
      // so a hung request must fail instead of holding the page skeleton.
      { timeout: MY_PROFILE_TIMEOUT_MS }
    );
    return response.data;
  }

  async updateMyProfile(
    data: UpdateSelfProfileDTO
  ): Promise<ResponseData<SelfProfileDTO>> {
    const response = await this.put<ResponseData<SelfProfileDTO>>(
      `${this.basePath}/me`,
      data
    );
    return response.data;
  }

  async getMyNotificationPreferences(): Promise<
    ResponseData<NotificationPreferencesDTO>
  > {
    const response = await this.get<ResponseData<NotificationPreferencesDTO>>(
      `${this.basePath}/me/notification-preferences`
    );
    return response.data;
  }

  async updateMyNotificationPreferences(
    data: NotificationPreferencesDTO
  ): Promise<ResponseData<NotificationPreferencesDTO>> {
    const response = await this.put<ResponseData<NotificationPreferencesDTO>>(
      `${this.basePath}/me/notification-preferences`,
      data
    );
    return response.data;
  }

  async updateMySecuritySettings(
    data: UpdateSecuritySettingsDTO
  ): Promise<ResponseData<UpdateSecuritySettingsDTO>> {
    const response = await this.patch<ResponseData<UpdateSecuritySettingsDTO>>(
      `${this.basePath}/me/security`,
      data
    );
    return response.data;
  }

  async updateMyLanguagePreference(
    data: UpdateLanguagePreferenceDTO
  ): Promise<ResponseData<UpdateLanguagePreferenceDTO>> {
    const response = await this.patch<
      ResponseData<UpdateLanguagePreferenceDTO>
    >(`${this.basePath}/me/language`, data);
    return response.data;
  }

  async getMyCareAvailability(): Promise<ResponseData<CareAvailabilityDTO>> {
    const response = await this.get<ResponseData<CareAvailabilityDTO>>(
      `${this.basePath}/me/care-availability`
    );
    return response.data;
  }

  async updateMyCareAvailability(
    data: UpdateCareAvailabilityDTO
  ): Promise<ResponseData<CareAvailabilityDTO>> {
    const response = await this.put<ResponseData<CareAvailabilityDTO>>(
      `${this.basePath}/me/care-availability`,
      data
    );
    return response.data;
  }

  async getDspCareAvailability(
    id: string
  ): Promise<ResponseData<CareAvailabilityDTO>> {
    const response = await this.get<ResponseData<CareAvailabilityDTO>>(
      `${this.basePath}/${id}/care-availability`
    );
    return response.data;
  }

  async updateDspCareAvailability(
    id: string,
    data: UpdateCareAvailabilityDTO
  ): Promise<ResponseData<CareAvailabilityDTO>> {
    const response = await this.put<ResponseData<CareAvailabilityDTO>>(
      `${this.basePath}/${id}/care-availability`,
      data
    );
    return response.data;
  }

  async updateMyDisplayPreferences(
    data: UpdateDisplayPreferencesDTO
  ): Promise<ResponseData<DisplayPreferencesDTO>> {
    const response = await this.put<ResponseData<DisplayPreferencesDTO>>(
      `${this.basePath}/me/display-preferences`,
      data
    );
    return response.data;
  }

  async updateMyCommunicationPreferences(
    data: UpdateCommunicationPreferencesDTO
  ): Promise<ResponseData<SelfProfileDTO>> {
    const response = await this.put<ResponseData<SelfProfileDTO>>(
      `${this.basePath}/me/communication-preferences`,
      data
    );
    return response.data;
  }

  async completeMyWelcomePreferences(
    data: CompleteWelcomePreferencesDTO
  ): Promise<ResponseData<SelfProfileDTO>> {
    const response = await this.put<ResponseData<SelfProfileDTO>>(
      `${this.basePath}/me/welcome-preferences`,
      data
    );
    return response.data;
  }

  async assignClient(
    assignClientDTO: AssignClientDTOType
  ): Promise<ResponseData<unknown>> {
    const response = await this.post<ResponseData<unknown>>(
      `${this.basePath}/assign-client`,
      assignClientDTO
    );
    return response.data;
  }

  async getDSPClients(
    id: string
  ): Promise<ResponseData<{ clientIds: string[] }>> {
    const response = await this.get<ResponseData<{ clientIds: string[] }>>(
      `${this.basePath}/dsp-clients/${id}`
    );
    return response.data;
  }

  async getUserById(params: {
    id: string;
    columns?: string[];
  }): Promise<ResponseData<User>> {
    const { id, columns } = params;
    const response = await this.get<ResponseData<User>>(
      `${this.basePath}/${id}`,
      {
        params: {
          columns
        }
      }
    );
    return response.data;
  }

  async getManyUserByIds(params: {
    ids: string[];
    columns?: string[];
  }): Promise<ResponseData<User[]>> {
    const response = await this.get<ResponseData<User[]>>(
      `${this.basePath}/many`,
      { params }
    );
    return response.data;
  }

  async checkUserPhoneAvailable(
    phone: string,
    excludeUserId?: string
  ): Promise<ResponseData<{ available: boolean }>> {
    const response = await this.get<ResponseData<{ available: boolean }>>(
      `${this.basePath}/check-user-phone`,
      {
        params: {
          phone,
          ...(excludeUserId ? { excludeUserId } : {})
        }
      }
    );
    return response.data;
  }

  async checkDspPhoneAvailable(
    phone: string,
    excludeUserId?: string
  ): Promise<ResponseData<{ available: boolean }>> {
    return this.checkUserPhoneAvailable(phone, excludeUserId);
  }

  async getMyChatAdmin(): Promise<ResponseData<DspChatAdminContact>> {
    const response = await this.get<ResponseData<DspChatAdminContact>>(
      `${this.basePath}/my-chat-admin`
    );
    return response.data;
  }

  async getMyChatRecipients(): Promise<ResponseData<DspChatAdminContact[]>> {
    const response = await this.get<ResponseData<DspChatAdminContact[]>>(
      `${this.basePath}/my-chat-recipients`
    );
    return response.data;
  }

  async getUserChatList<T = unknown>(
    params: object
  ): Promise<ResponseData<PaginatedData<T>>> {
    const response = await this.get<ResponseData<PaginatedData<T>>>(
      `${this.basePath}/chat`,
      { params }
    );
    return response.data;
  }

  async downloadMyProfileImageToBlob(): Promise<{
    blob: Blob;
    filename: string;
  }> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/me/profile-image/download`,
      { responseType: 'blob' }
    );
    let filename = 'profile-image';
    const cd = res.headers['content-disposition'];
    if (typeof cd === 'string') {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
      if (utf8?.[1]) {
        try {
          filename = decodeURIComponent(utf8[1].trim());
        } catch {
          filename = utf8[1].trim();
        }
      } else {
        const quoted = /filename="([^"]+)"/i.exec(cd);
        if (quoted?.[1]) {
          try {
            filename = decodeURIComponent(quoted[1]);
          } catch {
            filename = quoted[1];
          }
        }
      }
    }
    const blob = res.data;
    if (!(blob instanceof Blob)) {
      throw new Error('Invalid profile image response');
    }
    if (blob.type?.includes('json') || blob.type?.includes('text/plain')) {
      const text = await blob.text();
      let message = 'Could not download profile image';
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed?.message) message = parsed.message;
      } catch {
        /* not JSON */
      }
      throw new Error(message);
    }
    return { blob, filename };
  }

  async uploadMyProfileImage(
    file: File
  ): Promise<ResponseData<{ profileImageFileId: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await this.post<
      ResponseData<{ profileImageFileId: string }>
    >(`${this.basePath}/me/profile-image`, formData);
    return response.data;
  }

  async removeMyProfileImage(): Promise<ResponseData<null>> {
    const response = await this.delete<ResponseData<null>>(
      `${this.basePath}/me/profile-image`
    );
    return response.data;
  }
}

export const userRepository = new UserRepository();
