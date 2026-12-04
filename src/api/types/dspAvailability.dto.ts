export type AvailabilityIntervalPayload = {
  startTime: string;
  endTime: string;
};

export type AvailabilityDayPayload = {
  dayOfWeek: number;
  isActive: boolean;
  intervals: AvailabilityIntervalPayload[];
};

export type UpsertDspAvailabilityPayload = {
  dspId: string;
  startDate?: string | null;
  endDate?: string | null;
  days: AvailabilityDayPayload[];
  excludeDates?: string[];
};

export type DspAvailabilityExcludeDateDTO = {
  id: string;
  excludeDate: string;
};

export type DspAvailabilityIntervalDTO = {
  id: string;
  startTime: string;
  endTime: string;
};

export type DspAvailabilityDayDTO = {
  id: string;
  dayOfWeek: number;
  isActive: boolean;
  intervals: DspAvailabilityIntervalDTO[];
};

export type DspAvailabilityDTO = {
  id: string;
  orgId: string;
  dspId: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  days: DspAvailabilityDayDTO[];
  excludeDates?: DspAvailabilityExcludeDateDTO[];
  dsp?: {
    id: string;
    firstName?: string;
    lastName?: string;
  };
};
