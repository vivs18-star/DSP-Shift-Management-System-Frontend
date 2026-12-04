import { useCallback, useState } from 'react';

import { SHIFT_STATUS } from '@constant/index';

import { FamilyFreeformNotesAdminSection } from './FamilyFreeformNotesAdminSection';
import { ShiftCarePlanDocumentReadOnly } from './ShiftCarePlanDocumentReadOnly';
import { ShiftCarePlanSummary } from './ShiftCarePlanSummary';
import { ShiftEvidenceReadOnly } from './ShiftEvidenceReadOnly';
import { ShiftNotepadReadOnly } from './ShiftNotepadReadOnly';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';

const FAMILY_NOTES_VISIBLE_STATUSES = new Set<string>([
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.APPROVED,
  SHIFT_STATUS.IN_REVIEW,
  SHIFT_STATUS.REJECTED
]);

export function shouldShowFamilyNotesForAdmin(
  shiftStatus?: string | null
): boolean {
  return Boolean(shiftStatus && FAMILY_NOTES_VISIBLE_STATUSES.has(shiftStatus));
}

type Props = {
  visitId: string;
  clientId?: string;
  shiftStartedAt?: string | null;
  shiftStatus?: string | null;
  viewerRole: 'dsp' | 'admin' | 'family';
  familyFreeformNotes?: FamilyShiftFreeformNote[];
  isShiftRunning?: boolean;
  /** When true, family notes are rendered by the parent (e.g. at page top for admin). */
  hideFamilyNotes?: boolean;
  /** When true, notepad is rendered elsewhere (e.g. admin completed-shift header). */
  hideNotepad?: boolean;
};

export function CompletedShiftDocumentation({
  visitId,
  clientId,
  shiftStartedAt,
  shiftStatus,
  viewerRole,
  familyFreeformNotes = [],
  isShiftRunning = false,
  hideFamilyNotes = false,
  hideNotepad = false
}: Props) {
  const [carePlanName, setCarePlanName] = useState<string | undefined>();
  const handleCarePlanNameResolved = useCallback((name?: string) => {
    setCarePlanName(name);
  }, []);

  return (
    <>
      {viewerRole === 'admin' &&
      shouldShowFamilyNotesForAdmin(shiftStatus) &&
      !hideFamilyNotes ? (
        <FamilyFreeformNotesAdminSection visitId={visitId} />
      ) : null}
      <ShiftCarePlanSummary
        visitId={visitId}
        carePlanName={carePlanName}
        viewerRole={viewerRole}
        isShiftRunning={isShiftRunning}
        familyChecklistNotes={familyFreeformNotes.filter(
          (note) =>
            note.noteScope === 'CHECKLIST' ||
            note.noteScope === 'ITEM' ||
            (!note.noteScope && note.shiftCarePlanItemId)
        )}
      />
      <ShiftCarePlanDocumentReadOnly
        clientId={clientId}
        shiftStartedAt={shiftStartedAt}
        viewerRole={viewerRole}
        onCarePlanNameResolved={handleCarePlanNameResolved}
      />
      {hideNotepad ? null : (
        <ShiftNotepadReadOnly visitId={visitId} viewerRole={viewerRole} />
      )}
      <ShiftEvidenceReadOnly visitId={visitId} />
    </>
  );
}
