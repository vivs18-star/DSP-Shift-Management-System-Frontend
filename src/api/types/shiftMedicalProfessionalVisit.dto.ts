export type MedicalProfessionalType =
  | 'MEDICAL_PROFESSIONAL'
  | 'CONSULTANT'
  | 'THERAPIST'
  | 'OTHER';

export interface ShiftMedicalProfessionalVisitDTO {
  id: string;
  visitId: string;
  professionalType: MedicalProfessionalType;
  otherProfessionalType: string | null;
  visitedAt: string;
  reason: string;
  createdByUserId: string;
  clientUpdatedAt: string;
  createdAt: string;
}

export interface CreateShiftMedicalProfessionalVisitPayload {
  id: string;
  visitId: string;
  professionalType: MedicalProfessionalType;
  otherProfessionalType?: string;
  visitedAt: string;
  reason: string;
  clientUpdatedAt?: string;
}

export interface BulkUpsertShiftMedicalProfessionalVisitPayload {
  items: CreateShiftMedicalProfessionalVisitPayload[];
}
