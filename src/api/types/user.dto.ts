import type { UiScaleValue } from '@/constants/displayPreferences';
import type { PreferredCommunicationMethod } from '@/constants/preferredCommunicationMethod';
import type { PreferredLanguage } from '@/constants/preferredLanguage';

export type { UiScaleValue } from '@/constants/displayPreferences';
export type { PreferredCommunicationMethod } from '@/constants/preferredCommunicationMethod';

export const USER_ROLE = {
  DSP: 'DSP',
  CARE_COORDINATOR: 'CARE_COORDINATOR',
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  FAMILY: 'FAMILY',
  RESPONSIBLE_PARTY: 'RESPONSIBLE_PARTY',
  CLIENT: 'CLIENT'
} as const;

/** Fixed system slugs (DSP/CC use caregiver/supervisor apps; ADMIN/SUPERADMIN/FAMILY use their own portals). */
export const SYSTEM_ROLE_SLUGS: readonly string[] = [
  USER_ROLE.DSP,
  USER_ROLE.CARE_COORDINATOR,
  USER_ROLE.ADMIN,
  USER_ROLE.SUPERADMIN,
  USER_ROLE.FAMILY,
  USER_ROLE.RESPONSIBLE_PARTY
];

/** Family and Designated Representative use the same portal, routes, and module rights. */
export function isFamilyPortalRole(slug: string | undefined | null): boolean {
  if (!slug) return false;
  const normalized = slug.toUpperCase();
  return (
    normalized === USER_ROLE.FAMILY ||
    normalized === USER_ROLE.RESPONSIBLE_PARTY
  );
}

/**
 * Custom roles use the same admin portal, route allowlists, and RBAC matrix as ADMIN.
 * Maps any non–system slug to `ADMIN` for UI routing; passes system slugs through unchanged.
 */
export function effectiveAdminPortalRoleSlug(
  slug: string | undefined | null
): string {
  if (!slug) return '';
  const u = slug.toUpperCase();
  if ((SYSTEM_ROLE_SLUGS as readonly string[]).includes(u)) {
    return u;
  }
  return USER_ROLE.ADMIN;
}

export const ROLE_NAMES = {
  DSP: 'DSP',
  SUPERADMIN: 'SuperAdmin',
  CARE_COORDINATOR: 'Care Coordinator',
  ADMIN: 'Admin',
  FAMILY: 'Family',
  RESPONSIBLE_PARTY: 'Designated Representative'
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

export interface RoleType {
  id: string;
  name: string;
  slug: string;
}

export interface IUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: RoleType;
  authProvider: string;
  token?: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: RoleType;
  authProvider: string;
  token?: string;
  mustChangePassword?: boolean;
  allowOneToTwoCare?: boolean;
  preferredLanguage?: PreferredLanguage;
}

export interface UserCaregiverPatientAssignmentDTO {
  patient?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
  };
}

export interface UserCurrentVisitDTO {
  status: string;
  clientName: string;
  startedAt: string;
  queuePosition?: number;
  waitTime: string;
}

export interface UserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string | null;
  city?: string | null;
  zipCode?: string | null;
  state?: string;
  county?: string;
  stateCounties?: { state: string; counties: string[] }[];
  role: RoleType;
  clientCount: number;
  caregiverPatients?: UserCaregiverPatientAssignmentDTO[];
  clientIds?: string[];
  currentVisit?: UserCurrentVisitDTO | null;
  currentVisits?: UserCurrentVisitDTO[];
  status: string;
  gender?: string | null;
  dateOfBirth?: string | null;
  mustChangePassword?: boolean;
  allowOneToTwoCare?: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  clockOutReminderDistanceValue?: number | null;
  clockOutReminderDistanceUnit?: 'MILES' | 'FEET' | null;
  clockOutReminderHours?: number | null;
}

export type SelfProfileDTO = Pick<
  UserDTO,
  | 'id'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'state'
  | 'county'
  | 'role'
  | 'createdAt'
  | 'updatedAt'
> & {
  allowOneToTwoCare?: boolean;
  joinedAt?: string;
  twoFactorEnabled?: boolean;
  preferredLanguage?: PreferredLanguage;
  preferredTimezone?: string | null;
  preferredCommunicationMethod?: PreferredCommunicationMethod | null;
  uiScaleDesktop?: UiScaleValue | null;
  uiScaleMobile?: UiScaleValue | null;
  welcomePreferencesCompletedAt?: string | null;
  /** Public privacy policy address exposed by `GET /user/me`. */
  privacyPolicyUrl?: string | null;
};

export type UpdateSelfProfileDTO = Pick<
  SelfProfileDTO,
  'firstName' | 'lastName' | 'phone' | 'state' | 'county'
>;

export type NotificationPreferencesDTO = {
  shiftReminders: boolean;
  messages: boolean;
  actionCenter: boolean;
  forms: boolean;
};

export type UpdateSecuritySettingsDTO = {
  twoFactorEnabled: boolean;
};

export type UpdateLanguagePreferenceDTO = {
  preferredLanguage: PreferredLanguage;
};

export type UpdateDisplayPreferencesDTO = {
  preferredTimezone?: string;
  uiScaleDesktop?: UiScaleValue;
  uiScaleMobile?: UiScaleValue;
};

export type DisplayPreferencesDTO = {
  preferredTimezone: string | null;
  uiScaleDesktop: UiScaleValue | null;
  uiScaleMobile: UiScaleValue | null;
};

export type CompleteWelcomePreferencesDTO = {
  preferredLanguage: PreferredLanguage;
  uiScaleDesktop?: UiScaleValue;
  uiScaleMobile?: UiScaleValue;
};

export type UpdateCommunicationPreferencesDTO = {
  preferredCommunicationMethod: PreferredCommunicationMethod;
  email?: string;
  phone?: string;
};

//   roles: [
//     {
//       name: string;
//       slug: string;
//       UserRole: {
//         user_id: string;
//         role_id: string;
//         tenant_id: string;
//       };
//     }
//   ];
// permissions?: string[] | [];
// }
