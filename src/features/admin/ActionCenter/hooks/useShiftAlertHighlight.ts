import { useEffect, useMemo, useRef } from 'react';

import { useShiftEvidenceList } from '@api/shiftEvidence';

import {
  applyShiftHighlightTargets,
  resolveShiftHighlightTargets,
  type ShiftReviewFocus
} from '../utils/shiftReviewFocus';

type VisitSnapshot = {
  notes?: string | null;
  clientPresentNote?: string | null;
  medicationReviewedNote?: string | null;
  safetyCheckNote?: string | null;
  followUpNote?: string | null;
};

export function useShiftAlertHighlight(options: {
  shiftId: string;
  shiftReviewFocus: ShiftReviewFocus | null | undefined;
  visitReady: boolean;
  visit: VisitSnapshot | undefined;
  scrollRootId?: string;
}) {
  const {
    shiftId,
    shiftReviewFocus,
    visitReady,
    visit,
    scrollRootId = 'completed-shifts-modal-body'
  } = options;

  const appliedForRef = useRef<string | null>(null);
  const { data: evidenceList } = useShiftEvidenceList(
    shiftId,
    Boolean(shiftId && shiftReviewFocus)
  );

  const notepadText = useMemo(() => {
    if (!evidenceList?.length) return null;
    return evidenceList
      .filter((e) => e.type === 'NOTEPAD')
      .map((e) => e.content?.trim())
      .filter(Boolean)
      .join('\n\n');
  }, [evidenceList]);

  useEffect(() => {
    if (!shiftReviewFocus || !visitReady || !visit) return;

    const focusKey = `${shiftId}:${shiftReviewFocus.alertType}:${shiftReviewFocus.details ?? ''}`;
    if (appliedForRef.current === focusKey) return;

    const root = document.getElementById(scrollRootId);
    if (!root) return;

    const targets = resolveShiftHighlightTargets(shiftReviewFocus, {
      ...visit,
      notepadText
    });
    if (targets.length === 0) return;

    let cleanupHighlight: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      cleanupHighlight = applyShiftHighlightTargets(root, targets);
      appliedForRef.current = focusKey;
    }, 450);

    return () => {
      window.clearTimeout(timer);
      cleanupHighlight?.();
    };
  }, [
    shiftReviewFocus,
    visitReady,
    visit,
    notepadText,
    shiftId,
    scrollRootId
  ]);

  useEffect(() => {
    if (!shiftReviewFocus) {
      appliedForRef.current = null;
    }
  }, [shiftReviewFocus]);
}
