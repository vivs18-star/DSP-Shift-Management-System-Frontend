import { shiftEmergencyReportRepository } from './repositories/shiftEmergencyReport';
import { CreateShiftEmergencyReportPayload } from './types/shiftEmergencyReport.dto';

import { useMutation } from '.';

export const useCreateShiftEmergencyReport = () => {
  return useMutation({
    mutationKey: ['shift-emergency-reports', 'create'],
    mutationFn: async (payload: CreateShiftEmergencyReportPayload) => {
      const response = await shiftEmergencyReportRepository.create(payload);
      return response.data.data;
    },
    showToast: false
  });
};
