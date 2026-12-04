export type TimeCardAdjustmentField =
  | 'GPS'
  | 'NOTES'
  | 'CARE_CHECKLIST'
  | 'START_TIME'
  | 'END_TIME';

export type TimeCardAdjustmentStatus = 'PENDING' | 'DENIED' | 'IMPLEMENTED';

export interface EligibleShiftOptionDTO {
  id: string;
  startedAt: string | null;
  endedAt: string | null;
  clientId: string;
  clientName: string;
}

export interface CreateTimeCardAdjustmentPayload {
  visitId: string;
  fieldToChange: TimeCardAdjustmentField;
  requestedValue: Record<string, unknown>;
  explanation?: string;
  timeChangeReason?: string;
}

export interface CreateClockOutTimeChangePayload {
  visitId: string;
  requestedEndedAt: string;
  timeChangeReason: string;
}

export interface TimeCardAdjustmentResolveDTO {
  id: string;
  visitId: string;
  status: TimeCardAdjustmentStatus;
  fieldToChange: TimeCardAdjustmentField;
  requestedValue: Record<string, unknown>;
  explanation: string | null;
  timeChangeReason: string | null;
  createdAt: string;
  tokenExpiresAt: string;
  shift: {
    id: string;
    startedAt: string | null;
    endedAt: string | null;
    notes: string | null;
    latitude: number | null;
    longitude: number | null;
    gpsAccuracy: number | null;
    address: string | null;
    clientName: string;
  };
  requester: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
}
