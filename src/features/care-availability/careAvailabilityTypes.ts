export const CARE_WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY'
] as const;

export type CareWeekday = (typeof CARE_WEEKDAYS)[number];

export type CareAvailabilityCategory =
  | 'CARE_EMPLOYMENT_TYPE'
  | 'CARE_MILES'
  | 'CARE_EMERGENCY_DISTANCE'
  | 'CARE_TIME_RANGE'
  | 'CARE_NOT_WILLING'
  | 'CARE_NURSE_SKILL'
  | 'CARE_OIS_LEVEL'
  | 'CARE_LANGUAGE'
  | 'CARE_SPECIALIZATION';

export type CareSelectionInput = {
  systemConfigId: string;
  weekday?: CareWeekday;
  explanation?: string;
};

export type CareAvailabilityBooleans = {
  acceptingNewClients: boolean;
  emergencyShiftCoverage: boolean;
  ableToTransport: boolean;
  hasOwnVehicle: boolean;
  medicationManagement: boolean;
  medicalEquipment: boolean;
  pbspSupport: boolean;
  oisCertification: boolean;
};

export type UpdateCareAvailabilityDTO = CareAvailabilityBooleans & {
  aboutMe: string | null;
  selections: CareSelectionInput[];
};

export type CareSelectionDTO = {
  systemConfigId: string;
  category: CareAvailabilityCategory;
  label: string;
  weekday: CareWeekday | null;
  explanation: string | null;
  retired: boolean;
};

export type CareAvailabilityDTO = CareAvailabilityBooleans & {
  aboutMe: string | null;
  selections: CareSelectionDTO[];
};

export type CareOption = {
  id: string;
  category: string;
  label: string;
};

export type CareAvailabilityFormState = CareAvailabilityBooleans & {
  aboutMe: string;
  options: CareOption[];
  /** Selected option ids per category (non-time-range categories). */
  selectedIds: Partial<Record<string, string[]>>;
  /** Selected CARE_TIME_RANGE option ids per weekday. */
  availability: Partial<Record<CareWeekday, string[]>>;
  /** Free-text explanations keyed by option id. */
  explanations: Record<string, string>;
};
