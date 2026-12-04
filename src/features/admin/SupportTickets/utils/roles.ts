import { USER_ROLE } from '@api/types/user.dto';

/**
 * DSP and Care Coordinator raise tickets, so they see the lean "My Tickets"
 * layout scoped to their own requests.
 */
export const isSupportTicketRequester = (roleSlug?: string | null): boolean => {
  const slug = roleSlug?.toUpperCase() ?? '';
  return slug === USER_ROLE.DSP || slug === USER_ROLE.CARE_COORDINATOR;
};

/**
 * Only the built-in Admin and SuperAdmin roles get the full queue: every ticket,
 * triage tabs, queue-wide filters and assignment. Custom employee roles are
 * support staff who only see (and work) the tickets assigned to them.
 */
export const hasFullSupportTicketAccess = (
  roleSlug?: string | null
): boolean => {
  const slug = roleSlug?.toUpperCase() ?? '';
  return slug === USER_ROLE.ADMIN || slug === USER_ROLE.SUPERADMIN;
};
