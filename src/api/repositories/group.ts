import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData, PaginatedData } from '@api/types';
import {
  GroupDTO,
  CreateGroupPayload,
  UpdateGroupPayload
} from '@api/types/group.dto';

export class GroupRepository extends BaseApiClient {
  private readonly basePath = '/group';

  constructor() {
    super();
  }

  async createGroup(
    data: CreateGroupPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async getGroupList(
    params?: object
  ): Promise<ResponseData<PaginatedData<GroupDTO>>> {
    const response = await this.get<ResponseData<PaginatedData<GroupDTO>>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getGroupById(id: string): Promise<ResponseData<GroupDTO>> {
    const response = await this.get<ResponseData<GroupDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async updateGroup(
    id: string,
    data: UpdateGroupPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.put<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async deleteGroup(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }
}

export const groupRepository = new GroupRepository();
