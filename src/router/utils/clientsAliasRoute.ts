import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';

/**
 * Where the short client URLs (`/clients`, `/clients/:id`, `/dsp/clients`,
 * `/dsp/clients/:id`) land for a role: DSPs get their My Clients list / client
 * detail (with its Checklist tab); admin portal roles get Client Management and
 * the read-only client view.
 */
export const resolveClientsAliasPath = (
  roleSlug: string | undefined | null,
  clientId?: string | null
): string => {
  const role = roleSlug?.toUpperCase();
  const id = clientId?.trim() ? encodeURIComponent(clientId.trim()) : null;

  if (role === USER_ROLE.DSP) {
    return id
      ? ROUTES.CLIENT_DETAIL.path.replace(':id', id)
      : ROUTES.CLIENTS.path;
  }

  if (!id) return ROUTES.ADMIN_CLIENT_MANAGEMENT.path;
  return (
    ROUTES.ADMIN_VIEW_CLIENT.navigatePath?.(id) ??
    ROUTES.ADMIN_VIEW_CLIENT.path.replace(':clientId', id)
  );
};
