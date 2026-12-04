import { USER_ROLE } from '@api/types/user.dto';

/**
 * Assign/claim is limited to built-in Admin & SuperAdmin.
 * Custom employee roles may have SUPPORT_TICKETS canEdit for the queue, but
 * they must not reassign tickets.
 */
export const canAssignSupportTickets = (
  roleSlug?: string | null,
  canEdit = false
): boolean => {
  if (!canEdit) return false;
  const slug = roleSlug?.toUpperCase() ?? '';
  return slug === USER_ROLE.ADMIN || slug === USER_ROLE.SUPERADMIN;
};
