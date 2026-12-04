import { SCHEDULE_TIME_INTERVAL } from '@constant/index';
import * as Yup from 'yup';

function isFifteenMinuteTime(value: string | undefined, isAllDay?: boolean) {
  if (!value || isAllDay || !value.includes('T')) return true;
  const minutes = Number(value.slice(14, 16));
  return Number.isFinite(minutes) && minutes % SCHEDULE_TIME_INTERVAL === 0;
}

export const EventSchema = Yup.object({
  title: Yup.string().trim().required('Title is required').max(200),
  description: Yup.string().trim().max(5000).nullable().optional(),
  isAllDay: Yup.boolean().default(false),
  startsAt: Yup.string()
    .required('Start is required')
    .test(
      'start-fifteen-minute',
      'Start time must be in 15-minute increments',
      function (startsAt) {
        const { isAllDay } = this.parent as { isAllDay?: boolean };
        return isFifteenMinuteTime(startsAt, isAllDay);
      }
    ),
  endsAt: Yup.string()
    .required('End is required')
    .test(
      'end-fifteen-minute',
      'End time must be in 15-minute increments',
      function (endsAt) {
        const { isAllDay } = this.parent as { isAllDay?: boolean };
        return isFifteenMinuteTime(endsAt, isAllDay);
      }
    )
    .test(
      'ends-after-starts',
      'End must be on or after start',
      function (endsAt) {
        const { startsAt, isAllDay } = this.parent as {
          startsAt?: string;
          isAllDay?: boolean;
        };
        if (!startsAt || !endsAt) return true;
        if (isAllDay) {
          return endsAt.slice(0, 10) >= startsAt.slice(0, 10);
        }
        return new Date(endsAt).getTime() >= new Date(startsAt).getTime();
      }
    ),
  location: Yup.string().trim().max(500).nullable().optional(),
  reminder1Minutes: Yup.number().nullable().optional(),
  reminder2Minutes: Yup.number().nullable().optional()
});

export type EventSchemaType = Yup.InferType<typeof EventSchema>;
