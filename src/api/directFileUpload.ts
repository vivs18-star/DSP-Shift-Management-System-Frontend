import axios from 'axios';

import type { ResponseData } from '@api/types';

/** Files at least this size upload to S3 in parallel instead of through the API. */
const DIRECT_UPLOAD_MIN_BYTES = 8 * 1024 * 1024;
const PART_CONCURRENCY = 4;

const METADATA_FIELDS = [
  'relatedEntityType',
  'relatedEntityId',
  'systemRecordName',
  'documentType',
  'clientFileTypeId',
  'effectiveDate',
  'expirationDate',
  'expiresAt',
  'tags',
  'description'
] as const;

type DirectPart = { partNumber: number; url: string };

type DirectSession = {
  token: string;
  partSize: number;
  parts: DirectPart[];
};

type InitData = {
  direct: boolean;
  uploads: DirectSession[];
};

type CompleteData = {
  uploaded: number;
  fileIds: string[];
};

export class DirectUploadUnavailable extends Error {
  constructor() {
    super('Direct upload unavailable');
    this.name = 'DirectUploadUnavailable';
  }
}

type ApiPost = <T>(url: string, body: unknown) => Promise<{ data: T }>;

export function shouldUseDirectUpload(files: File[]): boolean {
  return files.some((file) => file.size >= DIRECT_UPLOAD_MIN_BYTES);
}

export async function uploadFilesDirect(params: {
  post: ApiPost;
  formData: FormData;
  files: File[];
}): Promise<ResponseData<CompleteData>> {
  const metadata: Record<string, string> = {};
  for (const field of METADATA_FIELDS) {
    const value = params.formData.get(field);
    if (typeof value === 'string' && value.length > 0) {
      metadata[field] = value;
    }
  }

  let init: ResponseData<InitData>;
  try {
    const response = await params.post<ResponseData<InitData>>(
      '/files/direct/init',
      {
        ...metadata,
        files: params.files.map((file) => ({
          originalFilename: file.name,
          byteSize: file.size,
          mimeType: file.type || undefined
        }))
      }
    );
    init = response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      throw new DirectUploadUnavailable();
    }
    throw error;
  }

  if (!init?.data?.direct || init.data.uploads.length !== params.files.length) {
    throw new DirectUploadUnavailable();
  }

  const tokens = init.data.uploads.map((session) => session.token);
  try {
    const completed = await Promise.all(
      init.data.uploads.map((session, index) =>
        uploadSession(params.files[index], session)
      )
    );
    const response = await params.post<ResponseData<CompleteData>>(
      '/files/direct/complete',
      {
        files: completed.map((parts, index) => ({
          token: tokens[index],
          parts
        }))
      }
    );
    return response.data;
  } catch (error) {
    await params.post('/files/direct/abort', { tokens }).catch(() => undefined);
    if (error instanceof DirectUploadUnavailable) throw error;
    throw error;
  }
}

async function uploadSession(
  file: File,
  session: DirectSession
): Promise<Array<{ partNumber: number; etag: string }>> {
  const results: Array<{ partNumber: number; etag: string }> = [];
  let cursor = 0;

  async function worker() {
    while (cursor < session.parts.length) {
      const part = session.parts[cursor];
      cursor += 1;
      const start = (part.partNumber - 1) * session.partSize;
      const end = Math.min(start + session.partSize, file.size);
      let response: Response;
      try {
        response = await fetch(part.url, {
          method: 'PUT',
          body: file.slice(start, end)
        });
      } catch {
        throw new DirectUploadUnavailable();
      }
      if (!response.ok) {
        throw new DirectUploadUnavailable();
      }
      const etag = response.headers.get('ETag');
      if (!etag) {
        throw new DirectUploadUnavailable();
      }
      results.push({ partNumber: part.partNumber, etag });
    }
  }

  const workers = Math.min(PART_CONCURRENCY, session.parts.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results.sort((a, b) => a.partNumber - b.partNumber);
}
