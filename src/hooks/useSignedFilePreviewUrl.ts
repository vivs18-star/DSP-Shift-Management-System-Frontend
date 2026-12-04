import { useEffect, useState } from 'react';

import { loadFilePreviewObjectUrl } from '@api/files';

/** Loads a file preview via signed S3 URL with stream fallback. */
export function useSignedFilePreviewUrl(
  fileId: string | null | undefined,
  enabled = true
): { url: string | null; isLoading: boolean } {
  const [url, setUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !fileId) {
      setUrl(null);
      setIsLoading(false);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;
    setIsLoading(true);
    setUrl(null);

    void (async () => {
      try {
        objectUrl = await loadFilePreviewObjectUrl(fileId);
        if (!cancelled) setUrl(objectUrl);
      } catch {
        if (!cancelled) setUrl(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [enabled, fileId]);

  return { url, isLoading };
}
