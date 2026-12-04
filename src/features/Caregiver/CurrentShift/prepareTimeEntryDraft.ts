import { SHIFT_STATUS } from '@constant/index';

import { saveFormOffline } from '@/db';
import type { NewShiftSchemaType } from '@/types';

import type { ClockInWizardResult } from '../shared/ClockInWizardModal';

/**
 * Creates a local draft visit for manual time entry so care-plan snapshot
 * and offline documentation can attach to a stable visit id before submit.
 */
export async function prepareTimeEntryDraft(
  result: ClockInWizardResult
): Promise<string> {
  const now = new Date().toISOString();
  const offlineId = await saveFormOffline({
    clientId: result.clientId,
    address: result.address.trim(),
    status: SHIFT_STATUS.DRAFT,
    draft: true,
    isManualTimeEntry: true,
    isAdminOnly: Boolean(result.isUnityAdmin),
    synced: 0,
    shiftLogs: '[]',
    filePaths: [],
    orgName: 'Default Organization',
    startedAt: '',
    endedAt: '',
    serviceType: null,
    createdAt: now,
    updatedAt: now
  } as NewShiftSchemaType);

  if (!offlineId) {
    throw new Error('Unable to save local time entry draft.');
  }

  return String(offlineId);
}
