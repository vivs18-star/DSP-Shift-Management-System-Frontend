import { useEffect } from 'react';

import { setAppFormDirty } from '@/lib/cache/appUpdate';

/**
 * Reports form dirtiness to the app-update idle gate so a pending deploy
 * reload does not wipe unsaved work.
 */
export function useReportFormDirty(key: string, dirty: boolean): void {
  useEffect(() => {
    setAppFormDirty(key, dirty);
    return () => setAppFormDirty(key, false);
  }, [key, dirty]);
}
