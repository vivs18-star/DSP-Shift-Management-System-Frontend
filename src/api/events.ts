import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { eventsQueryKeyMap } from './common/events.queryKey';
import { eventsRepository } from './repositories/events';
import {
  CalendarEventItemDTO,
  CreateEventPayload,
  EventDetailDTO,
  EventIcsTokenDTO,
  EventsCalendarParams,
  UpdateEventPayload
} from './types/events.dto';

import { useMutation, useQuery } from '.';

export { EVENTS_KEYS } from './common/events.queryKey';

export const useEventsCalendar = (
  params: EventsCalendarParams & { enabled?: boolean }
): UseQueryResult<CalendarEventItemDTO[]> => {
  return useQuery({
    queryKey: eventsQueryKeyMap.calendar(params),
    queryFn: () =>
      eventsRepository.getCalendar({
        start: params.start,
        end: params.end,
        userId: params.userId
      }),
    enabled: params.enabled !== false && Boolean(params.start && params.end)
  });
};

export const useEventById = (
  id?: string,
  enabled = true
): UseQueryResult<EventDetailDTO> => {
  return useQuery({
    queryKey: eventsQueryKeyMap.detail(id ?? ''),
    queryFn: () => eventsRepository.getById(id!),
    enabled: enabled && Boolean(id)
  });
};

export const useCreateEvent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['events', 'create'],
    mutationFn: (payload: CreateEventPayload) =>
      eventsRepository.create(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventsQueryKeyMap.all() });
    }
  });
};

export const useUpdateEvent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['events', 'update'],
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: UpdateEventPayload;
    }) => eventsRepository.update(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventsQueryKeyMap.all() });
    }
  });
};

export const useDeleteEvent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['events', 'delete'],
    mutationFn: (id: string) => eventsRepository.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventsQueryKeyMap.all() });
    }
  });
};

export const useEventIcsToken = (
  enabled = true
): UseQueryResult<EventIcsTokenDTO> => {
  return useQuery({
    queryKey: eventsQueryKeyMap.icsToken(),
    queryFn: () => eventsRepository.getIcsToken(),
    enabled
  });
};

export const useRegenerateEventIcsToken = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['events', 'ics-regenerate'],
    mutationFn: () => eventsRepository.regenerateIcsToken(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventsQueryKeyMap.icsToken() });
    }
  });
};

export const useRevokeEventIcsToken = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['events', 'ics-revoke'],
    mutationFn: () => eventsRepository.revokeIcsToken(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: eventsQueryKeyMap.icsToken() });
    }
  });
};
