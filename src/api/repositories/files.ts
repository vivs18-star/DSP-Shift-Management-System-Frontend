import { BaseApiClient } from '@api/BaseApiClient';
import {
  DirectUploadUnavailable,
  shouldUseDirectUpload,
  uploadFilesDirect
} from '@api/directFileUpload';
import { parseContentDispositionFilename } from '@api/utils/contentDisposition';

import type { ResponseData } from '@api/types';
import type {
  FileListFilters,
  FileRecordBucketsPayload,
  FileSignedDownloadDTO,
  FileTypeBucketDTO,
  FileVersionRowDTO,
  FilesListPayload,
  ListFilesAdminParams
} from '@api/types/file.dto';

type FilesListApiEnvelope = {
  success: boolean;
  message: string;
  data: FilesListPayload;
};

type VersionsEnvelope = {
  success: boolean;
  message: string;
  data: FileVersionRowDTO[];
};

type TypeBucketsEnvelope = {
  success: boolean;
  message: string;
  data: FileTypeBucketDTO[];
};

type RecordBucketsEnvelope = {
  success: boolean;
  message: string;
  data: FileRecordBucketsPayload;
};

function adminFileQuery(
  params: FileListFilters & {
    page?: number;
    limit?: number;
    sortColumn?: string;
    sortOrder?: string;
  }
): Record<string, string | number> {
  return {
    ...(params.page ? { page: params.page } : {}),
    ...(params.limit ? { limit: Math.min(params.limit, 100) } : {}),
    ...(params.search?.trim() && { search: params.search.trim() }),
    ...(params.documentType?.trim() && {
      documentType: params.documentType.trim()
    }),
    ...(params.relatedPatientId?.trim() && {
      relatedPatientId: params.relatedPatientId.trim()
    }),
    ...(params.relatedDspId?.trim() && {
      relatedDspId: params.relatedDspId.trim()
    }),
    ...(params.relatedCareCoordinatorId?.trim() && {
      relatedCareCoordinatorId: params.relatedCareCoordinatorId.trim()
    }),
    ...(params.uploadedByUserId?.trim() && {
      uploadedByUserId: params.uploadedByUserId.trim()
    }),
    ...(params.uploadDateFrom?.trim() && {
      uploadDateFrom: params.uploadDateFrom.trim()
    }),
    ...(params.uploadDateTo?.trim() && {
      uploadDateTo: params.uploadDateTo.trim()
    }),
    ...(params.relatedEntityType?.trim() && {
      relatedEntityType: params.relatedEntityType.trim()
    }),
    ...(params.relatedEntityId?.trim() && {
      relatedEntityId: params.relatedEntityId.trim()
    }),
    ...(params.systemRecordName !== undefined && {
      systemRecordName: params.systemRecordName
    }),
    ...(params.sortColumn?.trim() && { sortColumn: params.sortColumn.trim() }),
    ...(params.sortOrder?.trim() && { sortOrder: params.sortOrder.trim() })
  };
}

export class FilesRepository extends BaseApiClient {
  private readonly basePath = '/files';

  constructor() {
    super();
  }

  async listForCareCoordinator(
    coordinatorId: string,
    params?: { page?: number; limit?: number }
  ): Promise<FilesListPayload> {
    const response = await this.get<FilesListApiEnvelope>(this.basePath, {
      params: {
        relatedCareCoordinatorId: coordinatorId,
        page: params?.page ?? 1,
        limit: Math.min(params?.limit ?? 50, 100)
      }
    });
    return response.data.data;
  }

  /** Admin global list (GET /files); same envelope as coordinator-scoped list. */
  async listAdmin(params: ListFilesAdminParams): Promise<FilesListPayload> {
    const response = await this.get<FilesListApiEnvelope>(this.basePath, {
      params: adminFileQuery(params)
    });
    return response.data.data;
  }

  async listTypeBuckets(params: FileListFilters): Promise<FileTypeBucketDTO[]> {
    const response = await this.get<TypeBucketsEnvelope>(
      `${this.basePath}/buckets`,
      { params: adminFileQuery(params) }
    );
    const raw = response.data.data;
    return Array.isArray(raw) ? raw : [];
  }

  async listRecordBuckets(
    params: FileListFilters & { page: number; limit: number }
  ): Promise<FileRecordBucketsPayload> {
    const response = await this.get<RecordBucketsEnvelope>(
      `${this.basePath}/record-buckets`,
      { params: adminFileQuery(params) }
    );
    return response.data.data;
  }

  /**
   * Generic admin upload (e.g. client or DSP scoped). Field names must match backend multipart contract.
   */
  async upload(formData: FormData): Promise<ResponseData<unknown>> {
    const files = formData
      .getAll('files')
      .filter((value): value is File => value instanceof File);
    if (shouldUseDirectUpload(files)) {
      try {
        return await uploadFilesDirect({
          post: (url, body) => this.post(url, body),
          formData,
          files
        });
      } catch (error) {
        if (!(error instanceof DirectUploadUnavailable)) throw error;
        console.warn(
          'Direct S3 upload is unavailable. Uploading through the API instead.'
        );
      }
    }
    const response = await this.post<ResponseData<unknown>>(
      this.basePath,
      formData
    );
    return response.data;
  }

  async listVersions(fileId: string): Promise<FileVersionRowDTO[]> {
    const response = await this.get<VersionsEnvelope>(
      `${this.basePath}/${fileId}/versions`
    );
    const raw = response.data.data;
    return Array.isArray(raw) ? raw : [];
  }

  async uploadNewVersion(
    fileId: string,
    formData: FormData
  ): Promise<
    ResponseData<{
      id: string;
      versionLabel: string | null;
      versionNumber: number;
    }>
  > {
    const response = await this.post<
      ResponseData<{
        id: string;
        versionLabel: string | null;
        versionNumber: number;
      }>
    >(`${this.basePath}/${fileId}/versions`, formData);
    return response.data;
  }

  async patchTags(
    fileId: string,
    tags: string[]
  ): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/${fileId}/tags`,
      { tags }
    );
    return response.data;
  }

  /** GET /files/:id — signed URL plus metadata. */
  async getById(id: string): Promise<FileSignedDownloadDTO> {
    const response = await this.get<ResponseData<FileSignedDownloadDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data.data;
  }

  async remove(id: string): Promise<{ success: boolean; message: string }> {
    const response = await this.delete<{
      success: boolean;
      message: string;
      data: { id: string };
    }>(`${this.basePath}/${id}`);
    return response.data;
  }

  /**
   * Authenticated binary download (Bearer via interceptors).
   */
  async downloadToBlob(id: string): Promise<{ blob: Blob; filename: string }> {
    const res = await this.getInstance().get<Blob>(
      `${this.basePath}/${id}/download`,
      { responseType: 'blob' }
    );
    return {
      blob: res.data,
      filename: parseContentDispositionFilename(
        res.headers['content-disposition']
      )
    };
  }
}

export const filesRepository = new FilesRepository();
