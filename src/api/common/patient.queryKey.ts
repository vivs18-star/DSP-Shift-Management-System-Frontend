export const PATIENT_KEYS_NAME = {
  LIST: 'patientList',
  DELETE_CLIENT: 'deleteClient',
  GET_CLIENT_BY_ID: 'getClientById',
  RISK_PLANS: 'patientRiskPlans',
  CARE_PLAN_DOCUMENTS: 'patientCarePlanDocuments',
  HOURS_HISTORY: 'clientHoursHistory',
  MILES_HISTORY: 'clientMilesHistory',
  RELATIONS_CALLS: 'clientRelationsCalls',
  CHECKLIST_ITEMS: 'patientChecklistItems'
};

export const patientQueryKeyMap = {
  patientList: (params?: object) =>
    [PATIENT_KEYS_NAME.LIST, params].filter((item) => item !== undefined),
  deleteClient: () => [PATIENT_KEYS_NAME.DELETE_CLIENT],
  getClientById: (id?: string) =>
    [PATIENT_KEYS_NAME.GET_CLIENT_BY_ID, id].filter(Boolean),
  riskPlans: (patientId?: string) =>
    [PATIENT_KEYS_NAME.RISK_PLANS, patientId].filter(Boolean),
  carePlanDocuments: (patientId?: string) =>
    [PATIENT_KEYS_NAME.CARE_PLAN_DOCUMENTS, patientId].filter(Boolean),
  hoursHistory: (id: string, page?: number) =>
    [PATIENT_KEYS_NAME.HOURS_HISTORY, id, page].filter(
      (item) => item !== undefined
    ),
  relationsCalls: (id: string, page?: number) =>
    [PATIENT_KEYS_NAME.RELATIONS_CALLS, id, page].filter(
      (item) => item !== undefined
    ),
  checklistItems: (patientId?: string) =>
    [PATIENT_KEYS_NAME.CHECKLIST_ITEMS, patientId].filter(Boolean)
};
