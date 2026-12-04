export type CreateShiftBehaviorReportPayload = {
  visitId: string;
  description: string;
};

export type ShiftBehaviorReportResult = {
  actionItemId: string;
};

export type ShiftBehaviorReportDTO = {
  id: string;
  description: string;
  createdAt: string;
};
