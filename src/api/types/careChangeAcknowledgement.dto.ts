export type CarePlanFieldChange = {
  oldValue: unknown;
  newValue: unknown;
};

export type CarePlanStructuredDiffDTO = {
  added: Array<Record<string, unknown>>;
  removed: Array<Record<string, unknown>>;
  modified: Array<{
    id: string;
    label: string;
    changes: Record<string, CarePlanFieldChange>;
  }>;
};

export type ClientCareChangeFieldDiffDTO = Record<
  string,
  CarePlanFieldChange
>;

export type PendingCareChangeAcknowledgementDTO = {
  acknowledgementId: string;
  eventId: string;
  clientId: string;
  clientName: string;
  createdAt: string;
  changeFields: ClientCareChangeFieldDiffDTO;
  carePlanDiff: CarePlanStructuredDiffDTO | null;
};

export type ClientCareChangeEventDTO = {
  id: string;
  clientId: string;
  orgId: string;
  createdAt: string;
  changeFields: ClientCareChangeFieldDiffDTO;
  carePlanDiff: CarePlanStructuredDiffDTO | null;
  carePlanHashBefore: string | null;
  carePlanHashAfter: string | null;
  supersededAt: string | null;
};

export type CareChangeEngagementUserDTO = {
  userId: string;
  firstName: string;
  lastName: string;
  acknowledgedAt: string | null;
};

export type CareChangeEventEngagementDTO = {
  eventId: string;
  clientId: string;
  createdAt: string;
  changeFields: ClientCareChangeFieldDiffDTO;
  carePlanDiff: CarePlanStructuredDiffDTO | null;
  pending: CareChangeEngagementUserDTO[];
  acknowledged: CareChangeEngagementUserDTO[];
};
