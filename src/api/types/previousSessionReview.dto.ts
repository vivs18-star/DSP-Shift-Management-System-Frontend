export type PreviousSessionReviewVisitPrefill = {
  serviceType: string | null;
  notes: string | null;
  clientPresent: boolean;
  clientPresentNote: string | null;
  medicationReviewed: boolean;
  medicationReviewedNote: string | null;
  followUp: boolean;
  followUpNote: string | null;
  safetyCheck: boolean;
  safetyCheckNote: string | null;
};

export type PreviousSessionReviewCompletedItem = {
  sourceLabelKey: string;
  label: string;
  status: 'COMPLETED';
  comment: string | null;
};

export type PreviousSessionReviewDTO = {
  sourceVisitId: string;
  sourceDsp: { id: string; firstName: string; lastName: string };
  endedAt: string | null;
  submittedAt: string | null;
  canAutofill: boolean;
  completedItems: PreviousSessionReviewCompletedItem[];
  summaryNotes: string | null;
  visitPrefill: PreviousSessionReviewVisitPrefill | null;
};
