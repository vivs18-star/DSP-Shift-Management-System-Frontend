// @vitest-environment jsdom
import { downloadFile, isFetchableSignedDownloadUrl } from '@api/files';
import { filesRepository } from '@api/repositories/files';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    getAll: vi.fn(),
    setMeta: vi.fn(),
    getMeta: vi.fn()
  }
}));

vi.mock('@api/repositories/files', () => ({
  filesRepository: {
    getById: vi.fn(),
    downloadToBlob: vi.fn()
  }
}));

describe('isFetchableSignedDownloadUrl', () => {
  it('accepts absolute http(s) URLs', () => {
    expect(
      isFetchableSignedDownloadUrl('https://s3.example/bucket/file.pdf')
    ).toBe(true);
    expect(isFetchableSignedDownloadUrl('http://localhost:9000/file')).toBe(
      true
    );
  });

  it('rejects relative disk keys, empty values, and non-http schemes', () => {
    expect(isFetchableSignedDownloadUrl('/uploads/client/org/file.pdf')).toBe(
      false
    );
    expect(isFetchableSignedDownloadUrl('')).toBe(false);
    expect(isFetchableSignedDownloadUrl(undefined)).toBe(false);
    expect(isFetchableSignedDownloadUrl('javascript:alert(1)')).toBe(false);
    expect(isFetchableSignedDownloadUrl('blob:https://app.example/1')).toBe(
      false
    );
  });
});

describe('downloadFile', () => {
  const click = vi.fn();
  const createObjectURL = vi.fn(() => 'blob:mock');
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    click.mockReset();
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL, revokeObjectURL })
    );
    vi.spyOn(document, 'createElement').mockImplementation(() => {
      return {
        click,
        rel: '',
        href: '',
        download: '',
        remove: vi.fn()
      } as unknown as HTMLAnchorElement;
    });
    vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('fetches a signed URL when GET /files/:id returns one', async () => {
    vi.mocked(filesRepository.getById).mockResolvedValue({
      id: 'file-1',
      originalFilename: 'Care Plan.pdf',
      signedUrl: 'https://s3.example/signed',
      mimeType: 'application/pdf',
      byteSize: 12,
      expiresAt: '2026-08-25T00:00:00.000Z',
      contentDisposition: 'inline',
      uploadedByUserId: 'user-1',
      relatedEntityType: 'PATIENT',
      relatedEntityId: 'patient-1',
      documentType: 'ISP',
      versionLabel: 'v1',
      tags: [],
      createdAt: '2026-08-01T00:00:00.000Z'
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['pdf']))
      })
    );

    await downloadFile('file-1', 'fallback.pdf');

    expect(fetch).toHaveBeenCalledWith('https://s3.example/signed', {
      credentials: 'omit'
    });
    expect(filesRepository.downloadToBlob).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('falls back to the stream route for disk /uploads URLs', async () => {
    vi.mocked(filesRepository.getById).mockResolvedValue({
      id: 'file-1',
      originalFilename: 'legacy.pdf',
      signedUrl: '/uploads/client/org/legacy.pdf',
      mimeType: 'application/pdf',
      byteSize: 12,
      expiresAt: '2026-08-25T00:00:00.000Z',
      contentDisposition: 'inline',
      uploadedByUserId: 'user-1',
      relatedEntityType: 'PATIENT',
      relatedEntityId: 'patient-1',
      documentType: null,
      versionLabel: null,
      tags: [],
      createdAt: '2026-08-01T00:00:00.000Z'
    });
    vi.mocked(filesRepository.downloadToBlob).mockResolvedValue({
      blob: new Blob(['legacy']),
      filename: 'legacy.pdf'
    });

    await downloadFile('file-1', 'fallback.pdf');

    expect(filesRepository.downloadToBlob).toHaveBeenCalledWith('file-1');
  });

  it('falls back when signed fetch fails', async () => {
    vi.mocked(filesRepository.getById).mockResolvedValue({
      id: 'file-1',
      originalFilename: 'Care Plan.pdf',
      signedUrl: 'https://s3.example/signed',
      mimeType: 'application/pdf',
      byteSize: 12,
      expiresAt: '2026-08-25T00:00:00.000Z',
      contentDisposition: 'inline',
      uploadedByUserId: null,
      relatedEntityType: 'PATIENT',
      relatedEntityId: 'patient-1',
      documentType: null,
      versionLabel: null,
      tags: [],
      createdAt: '2026-08-01T00:00:00.000Z'
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 403 })
    );
    vi.mocked(filesRepository.downloadToBlob).mockResolvedValue({
      blob: new Blob(['streamed']),
      filename: 'Care Plan.pdf'
    });

    await downloadFile('file-1', 'fallback.pdf');

    expect(filesRepository.downloadToBlob).toHaveBeenCalledWith('file-1');
  });

  it('falls back when signed fetch throws (CORS / network)', async () => {
    vi.mocked(filesRepository.getById).mockResolvedValue({
      id: 'file-1',
      originalFilename: 'Care Plan.pdf',
      signedUrl: 'https://s3.example/signed',
      mimeType: 'application/pdf',
      byteSize: 12,
      expiresAt: '2026-08-25T00:00:00.000Z',
      contentDisposition: 'inline',
      uploadedByUserId: null,
      relatedEntityType: 'PATIENT',
      relatedEntityId: 'patient-1',
      documentType: null,
      versionLabel: null,
      tags: [],
      createdAt: '2026-08-01T00:00:00.000Z'
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    );
    vi.mocked(filesRepository.downloadToBlob).mockResolvedValue({
      blob: new Blob(['streamed']),
      filename: 'Care Plan.pdf'
    });

    await downloadFile('file-1', 'fallback.pdf');

    expect(filesRepository.getById).toHaveBeenCalledWith('file-1');
    expect(filesRepository.downloadToBlob).toHaveBeenCalledWith('file-1');
  });
});
