export interface IClient {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientDTO {
  id: string;
  firstName: string;
  lastName: string;
  caregiverPatients?: {
    /** Populated by GET /patient joins (TypeORM `dsp` relation). */
    dsp?: {
      id: string;
      firstName: string;
      lastName: string;
    };
    caregiver?: {
      id: string;
      firstName: string;
      lastName: string;
    };
  }[];
  address: string;
  phone?: string;
  primaryContactName?: string | null;
  primaryContactPhone?: string | null;
  profileImageFileId?: string | null;
  notes?: string;
  /** Remaining authorized hours for this client. */
  availableHours?: number | null;
  availableMiles?: number | null;
  monthlyMilesAllocation?: number | null;
  dateOfService?: string | null;
  monthlyHoursAllocation?: number | null;
  createdAt: string;
  updatedAt: string;
  /** Present when GET /patient/:id (or list `columns`) includes them — match backend column names. */
  status?: string;
  careCoordinatorId?: string;
  evvException?: boolean;
  allowTwoToOneCare?: boolean;
  allowThreeToOneCare?: boolean;
  mileageAllowed?: boolean;
  medicationSupportRequired?: boolean;
  /** Hydrate care supports checklist when API returns labels or structured items. */
  carePlanLabels?: string[];
  carePlanItems?: { id?: string; label: string }[];
  carePlanNeedsResubmission?: boolean;
  dspIds?: string[];
  dspId?: string[];
  /** Assigned DSP user ids who live with the client. */
  livingWithDspIds?: string[];
  /** Designated Representative user ids attached to this client. */
  responsiblePartyIds?: string[];
  /** Yes/No flag applied to attached Designated Representatives (stored only in v1). */
  accessToSensitiveInformation?: boolean;
  lastCallAt?: string | null;
  /** GET /patient/:id: whether the caller may edit this client (View Client Edit button). */
  canEdit?: boolean;
  safeZones?: {
    id: string;
    label: string;
    address: string;
    latitude: number;
    longitude: number;
  }[];
}
