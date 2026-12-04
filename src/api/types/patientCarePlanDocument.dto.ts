/** Row from GET /patient/:id/care-plan-documents */
export type PatientCarePlanDocumentFileDTO = {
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

export type PatientCarePlanDocumentsPayload = {
  files: PatientCarePlanDocumentFileDTO[];
};
