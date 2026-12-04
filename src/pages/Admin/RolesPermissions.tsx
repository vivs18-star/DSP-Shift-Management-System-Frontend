import RolesPermissions from '@features/admin/RolesPermissions';

/** Full-height shell — parent LayoutMainScroll uses overflow-hidden on this route. */
const RolesPermissionsPage = () => (
  <div className="flex h-full min-h-0 w-full flex-1 flex-col">
    <RolesPermissions />
  </div>
);

export default RolesPermissionsPage;
