export type StaffingRatio = 'ONE_TO_ONE' | 'TWO_TO_ONE' | 'THREE_TO_ONE';

export type CareSessionStatus = 'OPEN' | 'CLOSED';

export type ConfirmationRole = 'EXISTING_DSP' | 'INCOMING_DSP';

export type ConfirmationResponse =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DENIED'
  | 'TIMED_OUT';

export type CareStaffingIntervalDTO = {
  id: string;
  careSessionId: string;
  ratio: StaffingRatio;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
};

export type TwoToOneConfirmationDTO = {
  staffingRatio?: StaffingRatio;
  id: string;
  careSessionId: string;
  visitId: string;
  dspId: string;
  role: ConfirmationRole;
  response: ConfirmationResponse;
  deadlineAt: string;
  respondedAt: string | null;
  escalatedToAdmin: boolean;
  createdAt: string;
  dsp?: { id: string; firstName: string; lastName: string };
};

export type CareSessionDTO = {
  id: string;
  orgId: string;
  clientId: string;
  status: CareSessionStatus;
  startedAt: string;
  endedAt: string | null;
  intervals: CareStaffingIntervalDTO[];
  visits: Array<{
    id: string;
    dspId: string;
    status: string;
    startedAt: string;
    endedAt: string | null;
    dsp?: { id: string; firstName: string; lastName: string };
  }>;
  client?: { id: string; firstName: string; lastName: string };
};

export type ConfirmationRespondPayload = {
  response: 'CONFIRMED' | 'DENIED';
};
