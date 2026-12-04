import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import AdminDashboard from '@features/admin/Dashboard';
import CaregiverDashboard from '@features/Caregiver/Dashboard';
import SupervisorDashboard from '@features/Supervisor/Dashboard';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';

const Dashboard = () => {
  const user = useSelector(currentUser);
  const userRole = user?.role?.slug?.toUpperCase();
  const effectiveRole = effectiveAdminPortalRoleSlug(userRole);

  switch (effectiveRole) {
    case USER_ROLE.DSP:
      return <CaregiverDashboard />;
    case USER_ROLE.CARE_COORDINATOR:
      return <SupervisorDashboard />;
    case USER_ROLE.ADMIN:
    case USER_ROLE.SUPERADMIN:
      return <AdminDashboard />;
    default:
      return <AdminDashboard />;
  }
};
export default Dashboard;
