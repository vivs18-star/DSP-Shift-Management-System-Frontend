import type {
  DeveloperApplication,
  DeveloperApplicationCredential
} from '@api/types/developerApplications.dto';
import type { ModulePermissions } from '@redux/ducks/user';

/** RBAC module the API guards `/developer-applications` with. */
export const DEVELOPER_APPLICATIONS_RBAC_MODULE = 'SETTINGS';

/** Same limits as the API's CreateDeveloperApplicationDto. */
export const DEVELOPER_APPLICATION_NAME_MAX_LENGTH = 120;
export const DEVELOPER_APPLICATION_DESCRIPTION_MAX_LENGTH = 500;

export type SandboxCredentialActions = {
  canIssue: boolean;
  canRotate: boolean;
  canRevoke: boolean;
};

/**
 * Which Sandbox credential actions to offer, mirroring the API rules:
 * issue needs an active application without an active credential (create
 * permission); rotate needs an active application with an active credential
 * and revoke needs an active credential (edit permission).
 */
export const getSandboxCredentialActions = (
  application: Pick<DeveloperApplication, 'status' | 'sandboxCredential'>,
  permissions: Pick<ModulePermissions, 'canCreate' | 'canEdit'>
): SandboxCredentialActions => {
  const isActiveApp = application.status === 'ACTIVE';
  const hasActiveCredential =
    application.sandboxCredential?.status === 'ACTIVE';

  return {
    canIssue: permissions.canCreate && isActiveApp && !hasActiveCredential,
    canRotate: permissions.canEdit && isActiveApp && hasActiveCredential,
    canRevoke: permissions.canEdit && hasActiveCredential
  };
};

/** Translation key of a credential's status line (active / rotated / revoked). */
export const getCredentialStatusKey = (
  credential: Pick<DeveloperApplicationCredential, 'status' | 'revokedReason'>
): 'active' | 'rotated' | 'revoked' => {
  if (credential.status === 'ACTIVE') return 'active';
  return credential.revokedReason === 'ROTATED' ? 'rotated' : 'revoked';
};
