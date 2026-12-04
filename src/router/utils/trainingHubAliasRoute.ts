import {
  USER_ROLE,
  effectiveAdminPortalRoleSlug,
  isFamilyPortalRole
} from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';

export type TrainingHubAliasKind = 'hub' | 'video' | 'resource';

/**
 * Where the `/training-hub` URLs land (#1047). The learner Training Hub lives at
 * `/training` (`/training/videos/:id`, `/training/resources/:id`); `/training-hub`
 * is the API's base path and the admin page's last segment, so shared links and
 * bookmarks to `/training-hub…` used to fall through to the 404 page.
 *
 * DSPs (and any other non-admin-portal role) go to the learner pages; admin
 * portal roles (Admin, SuperAdmin, custom roles) only have the admin Training
 * Hub, so they land there. The route guard on the target still enforces access.
 */
export const resolveTrainingHubAliasPath = (
  roleSlug: string | undefined | null,
  kind: TrainingHubAliasKind = 'hub',
  contentId?: string | null
): string => {
  const role = roleSlug?.toUpperCase() ?? '';
  const isAdminPortal =
    !!role &&
    !isFamilyPortalRole(role) &&
    (role === USER_ROLE.SUPERADMIN ||
      effectiveAdminPortalRoleSlug(role) === USER_ROLE.ADMIN);

  if (isAdminPortal) return ROUTES.ADMIN_TRAINING_HUB.path;

  const id = contentId?.trim() ? encodeURIComponent(contentId.trim()) : null;
  if (id && kind === 'video') {
    return (
      ROUTES.TRAINING_HUB_VIDEO.navigatePath?.(id) ??
      ROUTES.TRAINING_HUB_VIDEO.path.replace(':id', id)
    );
  }
  if (id && kind === 'resource') {
    return (
      ROUTES.TRAINING_HUB_RESOURCE.navigatePath?.(id) ??
      ROUTES.TRAINING_HUB_RESOURCE.path.replace(':id', id)
    );
  }
  return ROUTES.TRAINING_HUB.path;
};
