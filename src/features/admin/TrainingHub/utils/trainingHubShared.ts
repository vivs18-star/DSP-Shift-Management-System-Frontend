import { ROLE_NAMES, USER_ROLE } from '@api/types/user.dto';

import type {
  TrainingContentCategory,
  TrainingContentStatus,
  TrainingContentType
} from '@api/types/trainingHub.dto';

export const TRAINING_CONTENT_TYPES: TrainingContentType[] = [
  'VIDEO',
  'SELF_GUIDED',
  'SOP_GUIDE',
  'QUICK_RESOURCE'
];

export const TRAINING_CONTENT_CATEGORIES: TrainingContentCategory[] = [
  'PLATFORM_BASICS',
  'SCHEDULING',
  'CLINICAL_NOTES',
  'TELEHEALTH_SESSIONS',
  'INTAKE',
  'INSURANCE_BILLING',
  'COMPLIANCE',
  'SUPPORT'
];

export const TRAINING_CONTENT_STATUSES: TrainingContentStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED'
];

/** System roles that can consume Training Hub learner content. */
export const TRAINING_HUB_AUDIENCE_ROLES = [
  USER_ROLE.DSP,
  USER_ROLE.CARE_COORDINATOR,
  USER_ROLE.ADMIN,
  USER_ROLE.SUPERADMIN
] as const;

export const TRAINING_HUB_AUDIENCE_OPTIONS = TRAINING_HUB_AUDIENCE_ROLES.map(
  (value) => ({
    value,
    label: ROLE_NAMES[value as keyof typeof ROLE_NAMES] ?? value
  })
);

export const formatDurationSeconds = (seconds: number | null | undefined) => {
  if (!seconds || seconds <= 0) return null;
  const mins = Math.max(1, Math.round(seconds / 60));
  return mins;
};

export const formatUserName = (
  user: { firstName: string | null; lastName: string | null } | null | undefined
) => {
  if (!user) return '—';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || '—';
};

export const splitCsv = (value: string) =>
  value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
