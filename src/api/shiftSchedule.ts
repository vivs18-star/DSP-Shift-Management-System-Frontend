import { shiftScheduleQueryKeyMap } from '@api/common/shiftSchedule.queryKey';
import { shiftScheduleRepository } from '@api/repositories/shiftSchedule';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  CancelMultipleShiftOccurrenceItemPayload,
  CreateShiftSchedulePayload,
  UpdateShiftSchedulePayload,
  RescheduleShiftOccurrencePayload
} from '@api/types/shiftSchedule.dto';

export { SHIFT_SCHEDULE_KEYS } from '@api/common/shiftSchedule.queryKey';

export const useShiftScheduleList = (filters?: {
  dspId?: string;
  clientId?: string;
  status?: string;
}) =>
  useQuery({
    queryKey: shiftScheduleQueryKeyMap.list(filters),
    queryFn: async () => {
      const res = await shiftScheduleRepository.list(filters);
      return res.data ?? [];
    }
  });

export const useShiftScheduleCalendar = (params: {
  start: string;
  end: string;
  dspId?: string;
  clientId?: string;
  enabled?: boolean;
}) =>
  useQuery({
    queryKey: shiftScheduleQueryKeyMap.calendar(params),
    queryFn: async () => {
      const res = await shiftScheduleRepository.getCalendar({
        start: params.start,
        end: params.end,
        dspId: params.dspId,
        clientId: params.clientId
      });
      return res.data ?? [];
    },
    enabled:
      params.enabled !== false && Boolean(params.clientId || params.dspId)
  });

export const useShiftScheduleById = (id?: string, enabled = true) =>
  useQuery({
    queryKey: shiftScheduleQueryKeyMap.detail(id ?? ''),
    queryFn: async () => {
      const res = await shiftScheduleRepository.getById(id!);
      return res.data;
    },
    enabled: enabled && Boolean(id)
  });

export const useCreateShiftSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateShiftSchedulePayload) =>
      shiftScheduleRepository.create(payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
      void qc.refetchQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    }
  });
};

export const useUpdateShiftSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scheduleId,
      payload
    }: {
      scheduleId: string;
      payload: UpdateShiftSchedulePayload;
    }) => shiftScheduleRepository.update(scheduleId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    }
  });
};

export const useRescheduleShiftOccurrence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scheduleId,
      payload
    }: {
      scheduleId: string;
      payload: RescheduleShiftOccurrencePayload;
    }) => shiftScheduleRepository.rescheduleOccurrence(scheduleId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    }
  });
};

export const useCancelShiftOccurrence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scheduleId,
      occurrenceDate,
      reason
    }: {
      scheduleId: string;
      occurrenceDate: string;
      reason?: string;
    }) =>
      shiftScheduleRepository.cancelOccurrence(
        scheduleId,
        occurrenceDate,
        reason
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    }
  });
};

export const useCancelMultipleShiftOccurrences = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (occurrences: CancelMultipleShiftOccurrenceItemPayload[]) =>
      shiftScheduleRepository.cancelMultipleOccurrences(occurrences),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    }
  });
};
