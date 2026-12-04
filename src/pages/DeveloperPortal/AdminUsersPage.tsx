import DeveloperPortalGuard from '@features/DeveloperPortal/Components/DeveloperPortalGuard';
import PortalUsersAdmin from '@features/DeveloperPortal/Components/PortalUsersAdmin';
import { canManagePortalUsers } from '@features/DeveloperPortal/utils/permissions';

export default function DeveloperAdminUsersPage() {
  return (
    <DeveloperPortalGuard isAllowed={canManagePortalUsers}>
      {(session) => <PortalUsersAdmin session={session} />}
    </DeveloperPortalGuard>
  );
}
