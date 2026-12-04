// Export the base client and singleton
export { medicationSupportRepository } from '@api/repositories/medicationSupport';
export { BaseApiClient, apiClient } from '@api/BaseApiClient';

// Export all repositories
export { visitRepository, VisitRepository } from '@api/repositories/visit';
export { authRepository, AuthRepository } from '@api/repositories/auth';
export {
  patientRepository,
  PatientRepository,
  type GetPatientListParams
} from '@api/repositories/patient';
export {
  activityLogRepository,
  ActivityLogRepository
} from '@api/repositories/activityLog';
export {
  shiftCarePlanRepository,
  ShiftCarePlanRepository
} from '@api/repositories/shiftCarePlan';
export {
  savedReportsRepository,
  SavedReportsRepository
} from '@api/repositories/savedReports';

export { groupRepository, GroupRepository } from '@api/repositories/group';
export { speechRepository, SpeechRepository } from '@api/repositories/speech';
export { trainingTtsRepository } from '@api/repositories/trainingTts';

// Re-export legacy axios methods for backward compatibility
export {
  axiosGet,
  axiosPost,
  axiosPut,
  axiosPatch,
  axiosDelete,
  PERMISSION_ERROR,
  PERMISSION_QUERY_KEYS_NAME
} from '@api/axios';

// Export default axios instance
export { default as axiosInstance } from '@api/axios';
