import { BaseApiClient } from '@api/BaseApiClient';
import {
  buildBulkImportFormData,
  buildBulkImportParams
} from '@api/utils/bulkImport';
import { parseContentDispositionFilename } from '@api/utils/contentDisposition';

import type { ResponseData } from '@api/types';
import type {
  BulkImportEntity,
  BulkImportReport,
  BulkImportRequest
} from '@api/types/bulkImport.dto';

export class BulkImportRepository extends BaseApiClient {
  private readonly basePath = '/bulk-import';

  constructor() {
    super();
  }

  /** `GET /bulk-import/templates/:entity` — CSV template (optionally with an example row). */
  async downloadTemplate(
    entity: BulkImportEntity,
    example = false
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await this.get<Blob>(`${this.basePath}/templates/${entity}`, {
      params: example ? { example: 'true' } : undefined,
      responseType: 'blob'
    });
    return {
      blob: res.data,
      filename: parseContentDispositionFilename(
        res.headers['content-disposition'],
        `${entity}-import-template.csv`
      )
    };
  }

  /** `POST /bulk-import/:entity` — multipart CSV (+ documents); returns the per-row report. */
  async runImport(
    request: BulkImportRequest,
    onProgress?: (percent: number) => void
  ): Promise<ResponseData<BulkImportReport>> {
    const response = await this.post<ResponseData<BulkImportReport>>(
      `${this.basePath}/${request.entity}`,
      buildBulkImportFormData(request.file, request.documents),
      {
        params: buildBulkImportParams(request),
        onUploadProgress: (event) => {
          if (!onProgress || !event.total) return;
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      }
    );
    return response.data;
  }
}

export const bulkImportRepository = new BulkImportRepository();
