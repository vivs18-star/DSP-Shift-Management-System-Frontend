import { useLocation } from 'react-router-dom';

import { AppPageSkeleton } from './patterns';
import { resolveDspRouteSkeleton } from './resolveDspRouteSkeleton';

const AuthRouteFallback = () => {
  const { pathname } = useLocation();
  const dspSkeleton = resolveDspRouteSkeleton(pathname);

  if (dspSkeleton) {
    return (
      <div className="relative min-h-screen w-full bg-background">
        {dspSkeleton}
      </div>
    );
  }

  return <AppPageSkeleton />;
};

export default AuthRouteFallback;
