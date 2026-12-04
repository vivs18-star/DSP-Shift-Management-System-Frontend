import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';

/** DSP uses the caregiver portal routes. CC/Admin use the admin portal paths. */
export const getSupportTicketListPath = (role?: string | null): string => {
  if (role === USER_ROLE.DSP) {
    return ROUTES.DSP_MY_TICKETS.path;
  }
  return ROUTES.ADMIN_SUPPORT_TICKETS.path;
};

export const getSupportTicketDetailPath = (
  ticketId: string,
  role?: string | null
): string => {
  if (role === USER_ROLE.DSP) {
    return ROUTES.DSP_MY_TICKET_DETAIL.navigatePath!(ticketId);
  }
  return ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.navigatePath!(ticketId);
};
