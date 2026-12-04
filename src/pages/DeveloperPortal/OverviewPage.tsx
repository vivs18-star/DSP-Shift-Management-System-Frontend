import DeveloperPortalGuard from '@features/DeveloperPortal/Components/DeveloperPortalGuard';
import DeveloperPortalOverview from '@features/DeveloperPortal/Components/DeveloperPortalOverview';

export default function DeveloperOverviewPage() {
  return (
    <DeveloperPortalGuard>
      {(session) => <DeveloperPortalOverview session={session} />}
    </DeveloperPortalGuard>
  );
}
