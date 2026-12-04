export type BlackoutTimeDTO = {
  id: string;
  orgId: string;
  reason: string;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  applyToAllClients: boolean;
  clientIds: string[];
  counties: string[];
  cities: string[];
  schools: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BlackoutTimeWritePayload = {
  reason: string;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  applyToAllClients: boolean;
  clientIds?: string[];
  counties?: string[];
  cities?: string[];
  schools?: string[];
  isActive?: boolean;
};

export type BlackoutExceptionRequestDTO = {
  id: string;
  orgId: string;
  blackoutId: string;
  clientId: string;
  dspId: string;
  explanation: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  denialReason?: string | null;
  blackout?: BlackoutTimeDTO;
  client?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    county?: string | null;
    school?: string | null;
    address?: string | null;
  };
  dsp?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  };
  tokenExpiresAt?: string;
  resolvedAt?: string | null;
  createdAt: string;
};

export type BlackoutCheckResult = {
  inBlackout: boolean;
  blackoutId?: string;
  reason?: string;
  hasApprovedException?: boolean;
  approvedExceptionId?: string | null;
  message?: string;
};
