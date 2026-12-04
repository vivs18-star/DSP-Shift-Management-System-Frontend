import { USER_ROLE } from '@api/types/user.dto';

/**
 * Roles allowed to work the Human Review Queue (`/review-queue`). Mirrors the
 * API's reviewer roles (Admin, SuperAdmin, Care Coordinator); custom admin-portal
 * roles are excluded because the API rejects them on these endpoints.
 */
export const REVIEW_QUEUE_REVIEWER_ROLES: readonly string[] = [
  USER_ROLE.ADMIN,
  USER_ROLE.SUPERADMIN,
  USER_ROLE.CARE_COORDINATOR
];

export const isReviewQueueReviewerRole = (
  role: string | null | undefined
): boolean =>
  Boolean(role) && REVIEW_QUEUE_REVIEWER_ROLES.includes(role!.toUpperCase());
