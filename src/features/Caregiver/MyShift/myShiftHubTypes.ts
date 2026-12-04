import type { NewShiftSchemaType } from '@/types';

import type { DashboardStatisticsDTO } from '@api/types/visits.dto';

type MyShiftVisitPatient = Record<string, string | null | undefined> & {
  firstName?: string;
  first_name?: string;
  lastName?: string;
  last_name?: string;
  address?: string;
  Address?: string;
  phone?: string;
  primaryContactName?: string | null;
  primary_contact_name?: string | null;
  primaryContactPhone?: string | null;
  primary_contact_phone?: string | null;
  profileImageFileId?: string | null;
  profile_image_file_id?: string | null;
};

export type MyShiftVisit = Omit<NewShiftSchemaType, 'patient'> & {
  status?: string;
  patient?: MyShiftVisitPatient;
};

export type MyShiftClientSummary = {
  clientId: string;
  firstName: string;
  lastName: string;
  address?: string;
  phone?: string;
  primaryContactName?: string | null;
  primaryContactPhone?: string | null;
  profileImageFileId?: string | null;
};

export type MyShiftTodayStats = {
  scheduledToday: number;
  completedToday: number;
  hoursWorkedToday: number;
  dashboard?: Pick<
    DashboardStatisticsDTO,
    'today' | 'thisWeek' | 'thisMonth' | 'totalCompleted'
  >;
};

export type MyShiftTimelineStatus =
  | 'completed'
  | 'upcoming'
  | 'skipped'
  | 'in_progress';

export type MyShiftTimelineKind =
  | 'shift_start'
  | 'lunch_start'
  | 'lunch_end'
  | 'break_start'
  | 'break_end'
  | 'shift_end';

export type MyShiftTimelineItem = {
  id: string;
  label: string;
  subtitle: string;
  timeLabel: string;
  status: MyShiftTimelineStatus;
  sortTime: number;
  kind: MyShiftTimelineKind;
};

export type BuildTimelineParams = {
  activeShift?: MyShiftVisit;
  todayVisits?: MyShiftVisit[];
  now?: Date;
};
