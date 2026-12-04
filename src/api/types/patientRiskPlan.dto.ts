/** Row from GET /patient/:id/risk-plans */
export type PatientRiskPlanFileDTO = {
  id: string;
  originalFilename: string;
  byteSize: number;
  mimeType: string | null;
  documentType: string | null;
  clientFileTypeId: string | null;
  expiresAt: string | null;
  versionLabel: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PatientRiskPlansPayload = {
  files: PatientRiskPlanFileDTO[];
};
