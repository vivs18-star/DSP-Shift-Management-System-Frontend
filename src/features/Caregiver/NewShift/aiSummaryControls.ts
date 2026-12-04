import type { ShiftNoteGenerateMode } from '@api/types/shiftCarePlan.dto';

export type AiSummaryControlState = {
  /** Always rewrite — append is only used by the "Add to AI Summary" button. */
  initialMode: ShiftNoteGenerateMode;
  originalDisabled: boolean;
  showFollowUpActions: boolean;
  actionsDisabled: boolean;
  appendLoading: boolean;
  rewriteLoading: boolean;
};

export function getAiSummaryControlState(
  _existingNotes: string,
  aiSummaryUsed: boolean,
  isGenerating: boolean,
  pendingMode: ShiftNoteGenerateMode | null
): AiSummaryControlState {
  return {
    // Primary "AI Suggested Summary" always rewrites, even when notes already exist.
    initialMode: 'rewrite',
    originalDisabled: aiSummaryUsed || isGenerating,
    showFollowUpActions: aiSummaryUsed,
    actionsDisabled: isGenerating,
    appendLoading: pendingMode === 'append',
    rewriteLoading: pendingMode === 'rewrite'
  };
}
