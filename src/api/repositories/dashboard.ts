import { BaseApiClient } from '@api/BaseApiClient';
import {
  AdminDashboardManageScope,
  SaveAdminDashboardLayoutPayload,
  SaveAdminDashboardQuickActionPreferencesPayload,
  SaveManagedRoleDashboardLayoutPayload,
  SaveManagedUserDashboardLayoutPayload
} from '@api/types/dashboard.dto';
import { AxiosResponse } from 'axios';

export class DashboardRepository extends BaseApiClient {
  private readonly basePath = '/dashboard';

  constructor() {
    super();
  }

  async getStats(): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/stats`);
  }

  async getWidgetCatalog(): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/widget-catalog`);
  }

  async getLayout(): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/layout`);
  }

  async saveUserLayout(
    payload: SaveAdminDashboardLayoutPayload
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/layout/user`, payload);
  }

  async saveOrgDefaultLayout(
    payload: SaveAdminDashboardLayoutPayload
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/layout/org-default`, payload);
  }

  async resetUserLayout(): Promise<AxiosResponse> {
    return this.delete(`${this.basePath}/layout/user`);
  }

  async saveQuickActionPreferences(
    payload: SaveAdminDashboardQuickActionPreferencesPayload
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/quick-actions/user`, payload);
  }

  async getManageRoles(): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/manage/roles`);
  }

  async getManageUsers(): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/manage/users`);
  }

  async getManagedLayout(
    scope: AdminDashboardManageScope,
    scopeKey: string
  ): Promise<AxiosResponse> {
    return this.get(`${this.basePath}/manage/layout`, {
      params: { scope, scopeKey }
    });
  }

  async saveManagedRoleLayout(
    payload: SaveManagedRoleDashboardLayoutPayload
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/manage/layout/role`, payload);
  }

  async saveManagedUserLayout(
    payload: SaveManagedUserDashboardLayoutPayload
  ): Promise<AxiosResponse> {
    return this.put(`${this.basePath}/manage/layout/user`, payload);
  }

  async resetManagedUserLayout(userId: string): Promise<AxiosResponse> {
    return this.delete(`${this.basePath}/manage/layout/user/${userId}`);
  }
}

export const dashboardRepository = new DashboardRepository();
