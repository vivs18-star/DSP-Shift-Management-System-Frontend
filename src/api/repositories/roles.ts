import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

export type RoleCategory = 'SYSTEM' | 'EMPLOYEE' | 'NON_EMPLOYEE';

export interface RolePermissionDto {
  id: string;
  module: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface RoleDto {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
  /** Some gateways/serializers expose snake_case */
  is_system?: boolean;
  category: RoleCategory;
  createdAt: string;
  permissions: RolePermissionDto[];
}

export interface CreateRolePayload {
  name: string;
  category?: 'EMPLOYEE' | 'NON_EMPLOYEE';
}

export interface UpdateRolePayload {
  name?: string;
  category?: 'EMPLOYEE' | 'NON_EMPLOYEE';
}

export interface UpsertPermissionsPayload {
  permissions: Array<{
    module: string;
    canView: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
  }>;
}

export interface RoleNotificationEmailDto {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationEmailPayload {
  email: string;
  name: string;
  isActive?: boolean;
}

export interface UpdateNotificationEmailPayload {
  email?: string;
  name?: string;
  isActive?: boolean;
}

export class RolesRepository extends BaseApiClient {
  private readonly basePath = '/roles';

  constructor() {
    super();
  }

  async getAll() {
    return this.get<ResponseData<RoleDto[]>>(this.basePath);
  }

  async getOne(id: string) {
    return this.get<ResponseData<RoleDto>>(`${this.basePath}/${id}`);
  }

  async create(data: CreateRolePayload) {
    return this.post<ResponseData<RoleDto>>(this.basePath, data);
  }

  async updateRole(id: string, data: UpdateRolePayload) {
    return this.patch<ResponseData<RoleDto>>(`${this.basePath}/${id}`, data);
  }

  async deleteRole(id: string) {
    return this.delete<ResponseData<void>>(`${this.basePath}/${id}`);
  }

  async getPermissions(id: string) {
    return this.get<ResponseData<RolePermissionDto[]>>(
      `${this.basePath}/${id}/permissions`
    );
  }

  async upsertPermissions(id: string, data: UpsertPermissionsPayload) {
    return this.put<ResponseData<RolePermissionDto[]>>(
      `${this.basePath}/${id}/permissions`,
      data
    );
  }

  async getAllNotificationEmails() {
    return this.get<ResponseData<RoleNotificationEmailDto[]>>(
      `${this.basePath}/notification-emails`
    );
  }

  async createNotificationEmail(data: CreateNotificationEmailPayload) {
    return this.post<ResponseData<RoleNotificationEmailDto>>(
      `${this.basePath}/notification-emails`,
      data
    );
  }

  async updateNotificationEmail(
    id: string,
    data: UpdateNotificationEmailPayload
  ) {
    return this.patch<ResponseData<RoleNotificationEmailDto>>(
      `${this.basePath}/notification-emails/${id}`,
      data
    );
  }

  async deleteNotificationEmail(id: string) {
    return this.delete<ResponseData<void>>(
      `${this.basePath}/notification-emails/${id}`
    );
  }
}

export const rolesRepository = new RolesRepository();
