import { useMutation, useQuery } from '@api/index';
import { reminderRepository } from '@api/repositories/reminder';
import {
  AcknowledgeReminderPayload,
  ClientReminderAssignmentInput,
  DueRemindersParams,
  ReminderWriteDTO
} from '@api/types/reminder.dto';
import { useQueryClient } from '@tanstack/react-query';

export const reminderQueryKeys = {
  all: () => ['reminders'] as const,
  clientAssignments: (clientId?: string | null) =>
    ['reminders', 'client-assignments', clientId] as const,
  due: (params?: DueRemindersParams) => ['reminders', 'due', params] as const
};

export const useGetReminders = (enabled = true) =>
  useQuery({
    queryKey: reminderQueryKeys.all(),
    queryFn: () => reminderRepository.getAll(),
    enabled,
    staleTime: 0
  });

export const useCreateReminder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reminders', 'create'],
    mutationFn: (data: ReminderWriteDTO) => reminderRepository.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderQueryKeys.all() });
    }
  });
};

export const useUpdateReminder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reminders', 'update'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: Partial<ReminderWriteDTO>;
    }) => reminderRepository.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderQueryKeys.all() });
    }
  });
};

export const useDeleteReminder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reminders', 'delete'],
    mutationFn: (id: string) => reminderRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderQueryKeys.all() });
    }
  });
};

export const useGetClientReminderAssignments = (
  clientId?: string | null,
  enabled = true
) =>
  useQuery({
    queryKey: reminderQueryKeys.clientAssignments(clientId),
    queryFn: () => reminderRepository.getClientAssignments(clientId as string),
    enabled: enabled && Boolean(clientId),
    staleTime: 0
  });

export const useUpdateClientReminderAssignments = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reminders', 'update-client-assignments'],
    showToast: false,
    mutationFn: ({
      clientId,
      assignments
    }: {
      clientId: string;
      assignments: ClientReminderAssignmentInput[];
    }) => reminderRepository.updateClientAssignments(clientId, assignments),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: reminderQueryKeys.clientAssignments(variables.clientId)
      });
    }
  });
};

export const useAcknowledgeReminder = () =>
  useMutation({
    mutationKey: ['reminders', 'acknowledge'],
    mutationFn: (data: AcknowledgeReminderPayload) =>
      reminderRepository.acknowledge(data),
    showToast: false
  });

export const fetchDueReminders = (params: DueRemindersParams) =>
  reminderRepository.getDue(params);
