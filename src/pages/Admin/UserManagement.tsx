import UserManagement from '@features/admin/Users';

const UserManagementPage = ({
  isDashboard = false
}: {
  isDashboard?: boolean;
}) => {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <UserManagement isDashboard={isDashboard} />
    </div>
  );
};

export default UserManagementPage;
