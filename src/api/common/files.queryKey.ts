export const FILES_QUERY_KEYS = {
  BY_CARE_COORDINATOR: 'careCoordinatorFiles',
  BY_DSP: 'dspFiles',
  BY_PATIENT_CLIENT: 'patientClientFiles',
  ADMIN_LIST: 'adminFilesList',
  ADMIN_BUCKETS: 'adminFileBuckets',
  FILE_VERSIONS: 'fileVersions'
} as const;

export const filesQueryKeyMap = {
  byCareCoordinator: (coordinatorId: string) =>
    [FILES_QUERY_KEYS.BY_CARE_COORDINATOR, coordinatorId] as const,
  byDsp: (dspId: string) => [FILES_QUERY_KEYS.BY_DSP, dspId] as const,
  byPatientClient: (patientId: string) =>
    [FILES_QUERY_KEYS.BY_PATIENT_CLIENT, patientId] as const,
  adminList: (params: unknown) =>
    [FILES_QUERY_KEYS.ADMIN_LIST, params] as const,
  typeBuckets: (params: unknown) =>
    [FILES_QUERY_KEYS.ADMIN_BUCKETS, 'types', params] as const,
  recordBuckets: (params: unknown) =>
    [FILES_QUERY_KEYS.ADMIN_BUCKETS, 'records', params] as const,
  fileVersions: (fileId: string) =>
    [FILES_QUERY_KEYS.FILE_VERSIONS, fileId] as const
};
