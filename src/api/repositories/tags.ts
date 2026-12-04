import { BaseApiClient } from '@api/BaseApiClient';

import type {
  TagAssignmentRowDto,
  TagAssignmentSubject,
  TagDto
} from '@api/types/tags.dto';

type Envelope<T> = { data: T; message: string };

export class TagsRepository extends BaseApiClient {
  private readonly basePath = '/tags';

  constructor() {
    super();
  }

  async list(
    params?: Record<string, string | number | boolean | undefined>
  ): Promise<Envelope<TagDto[] | { rows: TagDto[]; total: number }>> {
    const response = await this.get<
      Envelope<TagDto[] | { rows: TagDto[]; total: number }>
    >(this.basePath, { params });
    return response.data;
  }

  async previewExpirationChange(
    id: string,
    expirationDays: number | null
  ): Promise<
    Envelope<{
      isShortening: boolean;
      wouldRemoveCount: number;
      assignmentsAffected: number;
      currentExpirationDays: number | null;
      newExpirationDays: number | null;
    }>
  > {
    const params =
      expirationDays == null
        ? { expirationDays: '' }
        : { expirationDays: String(expirationDays) };
    const response = await this.get<
      Envelope<{
        isShortening: boolean;
        wouldRemoveCount: number;
        assignmentsAffected: number;
        currentExpirationDays: number | null;
        newExpirationDays: number | null;
      }>
    >(`${this.basePath}/${id}/expiration-preview`, { params });
    return response.data;
  }

  async getOne(id: string): Promise<Envelope<TagDto>> {
    const response = await this.get<Envelope<TagDto>>(`${this.basePath}/${id}`);
    return response.data;
  }

  async create(body: {
    label: string;
    expirationDays?: number | null;
    roleIds: string[];
  }): Promise<Envelope<TagDto>> {
    const response = await this.post<Envelope<TagDto>>(this.basePath, body);
    return response.data;
  }

  async update(
    id: string,
    body: {
      label?: string;
      expirationDays?: number | null;
      roleIds?: string[];
    }
  ): Promise<Envelope<TagDto>> {
    const response = await this.put<Envelope<TagDto>>(
      `${this.basePath}/${id}`,
      body
    );
    return response.data;
  }

  async remove(id: string): Promise<Envelope<{ id: string }>> {
    const response = await this.delete<Envelope<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getAssignments(
    subject: TagAssignmentSubject,
    subjectId: string
  ): Promise<Envelope<TagAssignmentRowDto[]>> {
    const response = await this.get<Envelope<TagAssignmentRowDto[]>>(
      `${this.basePath}/assignments/${subject}/${subjectId}`
    );
    return response.data;
  }

  async replaceAssignments(
    subject: TagAssignmentSubject,
    subjectId: string,
    tagIds: string[]
  ): Promise<Envelope<unknown[]>> {
    const response = await this.put<Envelope<unknown[]>>(
      `${this.basePath}/assignments/${subject}/${subjectId}`,
      { tagIds }
    );
    return response.data;
  }
}

export const tagsRepository = new TagsRepository();
