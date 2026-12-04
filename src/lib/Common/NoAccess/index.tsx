import { useEffect } from 'react';

import { getDefaultRouteForUser } from '@config/routeAccess';
import { ROUTES } from '@constant/routesPath';
import { handleLogout } from '@features/Authentication/utils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

const NoAccess = () => {
  const navigate = useNavigate();
  const user = useSelector(currentUser);

  const userRole = user.role?.slug?.toUpperCase();

  useEffect(() => {
    const accessibleRoute = getDefaultRouteForUser(userRole, user.permissions);
    if (accessibleRoute !== ROUTES.NO_ACCESS.path) {
      navigate(accessibleRoute, { replace: true });
    }
  }, [userRole, user.permissions, navigate]);

  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="max-w-655px w-full px-5">
        <div className="flex flex-col items-center gap-5 sm:gap-30px w-full">
          <div className="w-20 sm:w-28 lg:w-32 h-20 sm:h-28 lg:h-32 rounded-full flex items-center justify-center bg-primary/20">
            <Icon
              name="shield"
              className="icon-wrapper h-11 sm:h-14 lg:h-68px text-primary"
            />
          </div>
          <div className="flex flex-col gap-3 sm:gap-5 items-center">
            <h3 className="text-26px sm:text-4xl lg:text-44px font-bold leading-9 sm:leading-12 lg:leading-16 text-primary text-center">
              Access Restricted
            </h3>
            <p className="text-15px sm:text-lg lg:text-xl font-normal leading-6 lg:leading-7 text-primary text-center">
              You don't have permission to access any modules. Please contact
              your administrator to request the appropriate access.
            </p>
          </div>
          <div className="bg-primary/10 border border-primary rounded-14px p-2.5 sm:p-4 w-full flex items-center gap-2.5 sm:gap-4">
            <Icon
              name="lock"
              className="icon-wrapper w-18px h-18px sm:w-5 sm:h-5 text-primary shrink-0"
            />
            <p className="text-11px sm:text-xs font-normal leading-18px sm:leading-5 text-primary">
              If you believe this is an error, contact your system administrator
              to update your role permissions.
            </p>
          </div>
          <Button
            variant="filled"
            title="Logout"
            onClick={handleLogout}
            className="w-full rounded-14px font-semibold! text-lg! lg:text-xl! tracking-0.5px"
            parentClassName="w-full"
          />
        </div>
      </div>
    </div>
  );
};

export default NoAccess;
