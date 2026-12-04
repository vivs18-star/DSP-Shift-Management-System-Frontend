export type MedicationSignerRole = 'FAMILY' | 'INTERNAL_DSP' | 'EXTERNAL_DSP';

export type MedicationSupportAccessStatus = {
  medicationSupportRequired: boolean;
  hasPassword: boolean;
  tokenPresent: boolean;
  accessToken: string | null;
  urlPath: string | null;
  passwordUpdatedAt: string | null;
};

export type MedicationSupportGeneratedAccess = {
  accessToken: string;
  urlPath: string;
  password: string;
  passwordUpdatedAt: string;
};

export type MedicationLogEntryDTO = {
  id: string;
  logDate: string;
  /** Server-formatted `MM/DD/YY` log date. */
  logDateDisplay?: string;
  medicationGiven: string;
  dosageGiven: string;
  timeGiven: string;
  byName: string;
  signerName: string;
  signerRole: MedicationSignerRole;
  isSignOff: boolean;
  hasSignature: boolean;
  voidedAt: string | null;
  voidReason: string | null;
  createdAt: string;
  /** True when the current actor may edit or delete this entry. */
  canModify: boolean;
};

export type MedicationLogDayDTO = {
  logDate: string;
  /** Server-formatted `MM/DD/YY` log date. */
  logDateDisplay?: string;
  /** True when `logDate` is the server's current log day (entries can be added). */
  isToday?: boolean;
  clientFirstName: string;
  entries: MedicationLogEntryDTO[];
};

export type MedSupportSessionResponse = {
  sessionToken: string;
  expiresIn: string;
  clientFirstName: string;
  signerName: string;
  signerRole: MedicationSignerRole;
};

export type CreateMedSupportSessionPayload = {
  password: string;
  name: string;
  role: MedicationSignerRole;
};

export type CreateMedicationLogEntryPayload = {
  medicationGiven?: string;
  dosageGiven?: string;
  timeGiven: string;
  byName: string;
  signature: string;
  signOffOnly?: boolean;
};
