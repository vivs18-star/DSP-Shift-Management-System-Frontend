import { BaseApiClient } from '@api/BaseApiClient';
import {
  SystemConfigItem,
  SystemConfigLookupItem
} from '@api/types/systemConfig.dto';

export class SystemConfigRepository extends BaseApiClient {
  private readonly basePath = '/system-config';

  constructor() {
    super();
  }

  async getByCategory(category: string) {
    const response = await this.get<{ data: SystemConfigItem[] }>(
      `${this.basePath}?category=${category}`
    );
    return response.data;
  }

  async getLookupByCategory(category: string) {
    const response = await this.get<{ data: SystemConfigLookupItem[] }>(
      `${this.basePath}/lookup?category=${category}`
    );
    return response.data;
  }

  async getAll() {
    const response = await this.get<{
      data: Record<string, SystemConfigItem[]>;
    }>(`${this.basePath}/all`);
    return response.data;
  }

  async create(data: {
    category: string;
    label: string;
    metadata?: Record<string, unknown>;
    /** CARE_PLAN_OPTION only: "If checked, show" linked item ids. */
    showWhenCheckedItemIds?: string[];
  }) {
    const response = await this.post<{ data: SystemConfigItem }>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(
    id: string,
    data: {
      label?: string;
      metadata?: Record<string, unknown>;
      /** CARE_PLAN_OPTION only: replaces the links; `[]` clears them. */
      showWhenCheckedItemIds?: string[];
    }
  ) {
    const response = await this.patch<{ data: SystemConfigItem }>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async remove(id: string) {
    const response = await this.delete<{ data: { id: string } }>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async reorder(data: { category: string; orderedIds: string[] }) {
    const response = await this.patch<{ data: SystemConfigItem[] }>(
      `${this.basePath}/reorder`,
      data
    );
    return response.data;
  }
}

export const systemConfigRepository = new SystemConfigRepository();
