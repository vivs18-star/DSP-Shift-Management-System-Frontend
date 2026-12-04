import { filesQueryKeyMap, FILES_QUERY_KEYS } from '@api/common/files.queryKey';
import { filesRepository } from '@api/repositories/files';
import { type UseQueryResult, useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

import type {
  FileListFilters,
  FileRecordBucketsPayload,
  FileTypeBucketDTO,
  FileVersionRowDTO,
  FilesListPayload,
  ListFilesAdminParams
} from '@api/types/file.dto';

export const usePatientFilesList = (
  patientId: string | null,
  enabled: boolean
): UseQueryResult<FilesListPayload | undefined> => {
  return useQuery<FilesListPayload | undefined>({
    queryKey: filesQueryKeyMap.byPatientClient(patientId ?? ''),
    queryFn: async () => {
      if (!patientId) throw new Error('Missing patient id');
      const list = await filesRepository.listAdmin({
        page: 1,
        limit: 100,
        relatedPatientId: patientId
      });
      return { data: list, success: true, message: '' };
    },
    enabled: Boolean(enabled && patientId)
  });
};

export const useCareCoordinatorFilesList = (
  coordinatorId: string | null,
  enabled: boolean
): UseQueryResult<FilesListPayload | undefined> => {
  return useQuery<FilesListPayload | undefined>({
    queryKey: filesQueryKeyMap.byCareCoordinator(coordinatorId ?? ''),
    queryFn: async () => {
      if (!coordinatorId) throw new Error('Missing care coordinator id');
      const list = await filesRepository.listForCareCoordinator(coordinatorId);
      return { data: list, success: true, message: '' };
    },
    enabled: Boolean(enabled && coordinatorId)
  });
};

export const useDspFilesList = (
  dspId: string | null,
  enabled: boolean
): UseQueryResult<FilesListPayload | undefined> => {
  return useQuery<FilesListPayload | undefined>({
    queryKey: filesQueryKeyMap.byDsp(dspId ?? ''),
    queryFn: async () => {
      if (!dspId) throw new Error('Missing dsp id');
      const list = await filesRepository.listAdmin({
        page: 1,
        limit: 100,
        relatedDspId: dspId
      });
      return { data: list, success: true, message: '' };
    },
    enabled: Boolean(enabled && dspId)
  });
};

export const useDspShiftFormsList = (
  dspId: string | null,
  enabled: boolean
): UseQueryResult<FilesListPayload | undefined> => {
  return useQuery<FilesListPayload | undefined>({
    queryKey: [...filesQueryKeyMap.byDsp(dspId ?? ''), 'shift-form'],
    queryFn: async () => {
      if (!dspId) throw new Error('Missing dsp id');
      const list = await filesRepository.listAdmin({
        page: 1,
        limit: 100,
        relatedDspId: dspId,
        documentType: 'Shift Form'
      });
      return { data: list, success: true, message: '' };
    },
    enabled: Boolean(enabled && dspId)
  });
};

export const useFileTypeBuckets = (
  params: FileListFilters,
  enabled = true
): UseQueryResult<FileTypeBucketDTO[] | undefined> => {
  return useQuery<FileTypeBucketDTO[] | undefined>({
    queryKey: filesQueryKeyMap.typeBuckets(params),
    queryFn: async () => {
      const list = await filesRepository.listTypeBuckets(params);
      return { data: list, success: true, message: '' };
    },
    enabled
  });
};

export const useFileRecordBuckets = (
  params: FileListFilters & { page: number; limit: number },
  enabled = true
): UseQueryResult<FileRecordBucketsPayload | undefined> => {
  return useQuery<FileRecordBucketsPayload | undefined>({
    queryKey: filesQueryKeyMap.recordBuckets(params),
    queryFn: async () => {
      const list = await filesRepository.listRecordBuckets(params);
      return { data: list, success: true, message: '' };
    },
    enabled
  });
};

export const useAdminFilesList = (
  params: ListFilesAdminParams,
  enabled = true
): UseQueryResult<FilesListPayload | undefined> => {
  return useQuery<FilesListPayload | undefined>({
    queryKey: filesQueryKeyMap.adminList(params),
    queryFn: async () => {
      const list = await filesRepository.listAdmin(params);
      return { data: list, success: true, message: '' };
    },
    enabled
  });
};

export const useUploadAdminFile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => filesRepository.upload(formData),
    showToast: true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_PATIENT_CLIENT]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_DSP]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_CARE_COORDINATOR]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
    }
  });
};

/** POST /files with DSP linkage; `formData` must include files + related fields (caller builds). */
export const useUploadDspAdminFiles = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { dspId: string; formData: FormData }) =>
      filesRepository.upload(variables.formData),
    showToast: true,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: filesQueryKeyMap.byDsp(variables.dspId)
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
    }
  });
};

export const useFileVersions = (
  fileId: string | null,
  enabled: boolean
): UseQueryResult<FileVersionRowDTO[]> => {
  return useQuery<FileVersionRowDTO[]>({
    queryKey: filesQueryKeyMap.fileVersions(fileId ?? ''),
    queryFn: async () => {
      if (!fileId) throw new Error('Missing file id');
      const rows = await filesRepository.listVersions(fileId);
      return { data: rows, success: true, message: '' };
    },
    enabled: Boolean(fileId && enabled)
  });
};

export const useUploadFileVersion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      fileId,
      formData
    }: {
      fileId: string;
      formData: FormData;
    }) => filesRepository.uploadNewVersion(fileId, formData),
    showToast: true,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
      queryClient.invalidateQueries({
        queryKey: filesQueryKeyMap.fileVersions(variables.fileId)
      });
    }
  });
};

export const usePatchFileTags = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fileId, tags }: { fileId: string; tags: string[] }) =>
      filesRepository.patchTags(fileId, tags),
    showToast: true,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
      queryClient.invalidateQueries({
        queryKey: filesQueryKeyMap.fileVersions(variables.fileId)
      });
    }
  });
};

export const useDeleteFile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fileId: string) => filesRepository.remove(fileId),
    showToast: true,
    onSuccess: (_data, fileId) => {
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_CARE_COORDINATOR]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_DSP]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_PATIENT_CLIENT]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
      // Drop version cache for this id only — invalidating all fileVersions refetches
      // GET /files/:id/versions while the detail modal may still be mounted, causing 404 noise.
      void queryClient.cancelQueries({
        queryKey: filesQueryKeyMap.fileVersions(fileId),
        exact: true
      });
      queryClient.removeQueries({
        queryKey: filesQueryKeyMap.fileVersions(fileId),
        exact: true
      });
    }
  });
};

/** Absolute http(s) signed URLs can be fetched in the browser; /uploads/ keys cannot. */
export function isFetchableSignedDownloadUrl(
  url: string | null | undefined
): boolean {
  const trimmed = url?.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fetchBlobFromSignedUrl(signedUrl: string): Promise<Blob> {
  const res = await fetch(signedUrl, { credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`Signed download failed (${res.status})`);
  }
  return res.blob();
}

/** Prefer presigned S3 URL; returns an object URL suitable for `<img src>`. */
export async function loadFilePreviewObjectUrl(
  fileId: string
): Promise<string | null> {
  try {
    const meta = await filesRepository.getById(fileId);
    if (isFetchableSignedDownloadUrl(meta.signedUrl)) {
      const blob = await fetchBlobFromSignedUrl(meta.signedUrl);
      return URL.createObjectURL(blob);
    }
  } catch {
    // fall through to stream download
  }

  try {
    const { blob } = await filesRepository.downloadToBlob(fileId);
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function downloadFile(
  fileId: string,
  fallbackFilename: string
): Promise<void> {
  try {
    const meta = await filesRepository.getById(fileId);
    if (isFetchableSignedDownloadUrl(meta.signedUrl)) {
      const blob = await fetchBlobFromSignedUrl(meta.signedUrl);
      const name = meta.originalFilename?.trim() || fallbackFilename;
      triggerBrowserDownload(blob, name);
      return;
    }
  } catch {
    // Disk /uploads URLs, missing CORS, or older records: use the stream route.
  }

  const { blob, filename } = await filesRepository.downloadToBlob(fileId);
  const name =
    filename && filename !== 'download' ? filename : fallbackFilename;
  triggerBrowserDownload(blob, name);
}

/** @deprecated Use downloadFile */
export const downloadCareCoordinatorFile = downloadFile;

export type {
  FileListRowDTO,
  FileSignedDownloadDTO,
  FileVersionRowDTO,
  FilesListPayload,
  ListFilesAdminParams
} from '@api/types/file.dto';
