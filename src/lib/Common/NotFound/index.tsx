import { useEffect, useRef } from 'react';

import Button from '@lib/Common/Button';
import Image from '@lib/Common/Image';
import {
  getNotFoundRecoveryPath,
  leaveNotFoundPage
} from '@router/utils/recoveryRoutes';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import type { UserState } from '@redux/ducks/user';

import NotFoundBgBottomLeftCorner from '@/assets/images/notfoundbgbottomleftcorner.png';
import NotFoundBgBottomRightCorner from '@/assets/images/notfoundbgbottomrightcorner.png';
import NotFoundBgTopLeftCorner from '@/assets/images/notfoundbgtopleftcorner.png';
import NotFoundBgTopRightCorner from '@/assets/images/notfoundbgtoprightcorner.png';
import NotFoundImage from '@/assets/images/notfoundimage.png';

const NotFound = () => {
  const navigate = useNavigate();
  // Inline selector with a type-only import: importing `@redux/ducks/user` at
  // runtime pulls in tokenStorage → IndexedDB, and routesPath imports this
  // page eagerly, so every module importing ROUTES would open IndexedDB.
  const user = useSelector((state: { user: UserState }) => state.user);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleGoToDashboard = () =>
    leaveNotFoundPage(getNotFoundRecoveryPath(user), {
      navigate: (to, options) => navigate(to, options),
      isStillShown: () => isMountedRef.current,
      hardNavigate: (to) => window.location.replace(to),
      schedule: (callback, delayMs) => window.setTimeout(callback, delayMs)
    });

  const generateStars = (count = 250) => {
    return Array.from({ length: count }).map((_, i) => {
      const left = Math.random() * 100;
      const size = Math.random() * 3 + 1;
      const delay = Math.random() * 60;

      return (
        <div
          key={i}
          className="star absolute bg-white rounded-full opacity-70 animate-starfloat"
          style={{
            left: `${left}vw`,
            width: `${size}px`,
            height: `${size}px`,
            animationDelay: `-${delay}s` // negative = already running
          }}
        />
      );
    });
  };

  return (
    <div className="flex flex-col items-center h-screen justify-center text-center bg-primarybtn overflow-hidden w-full relative">
      {/* ⭐ Stars Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        {generateStars(250)}
      </div>
      <div className="absolute right-0 top-0 opacity-20">
        <Image
          imgPath={NotFoundBgTopRightCorner}
          className="w-48 sm:w-64 lg:w-80 xl:w-96 2xl:w-auto"
        />
      </div>
      <div className="absolute left-5 sm:left-0 top-28 sm:top-0 opacity-20">
        <Image
          imgPath={NotFoundBgTopLeftCorner}
          className="w-28 sm:w-40 lg:w-48 xl:w-56 2xl:w-auto"
        />
      </div>
      <div className="absolute left-0 bottom-0 opacity-20">
        <Image
          imgPath={NotFoundBgBottomLeftCorner}
          className="w-32 sm:w-44 lg:w-52 xl:w-64 2xl:w-auto"
        />
      </div>
      <div className="absolute right-5 sm:right-10 lg:right-20 xl:right-40 2xl:right-80 bottom-24 sm:bottom-10 2xl:bottom-24 opacity-20">
        <Image
          imgPath={NotFoundBgBottomRightCorner}
          className="w-20 sm:w-24 lg:w-32 2xl:w-auto"
        />
      </div>
      <div className="relative z-10 px-5 flex flex-col gap-5 lg:gap-10">
        <Image
          imgPath={NotFoundImage}
          className="w-xs sm:w-sm md:w-md lg:w-auto"
        />
        <Button
          variant="outline"
          title="Go To Dashboard"
          className="w-full uppercase rounded-14px font-bold!"
          parentClassName="w-full mt-5"
          onClick={handleGoToDashboard}
        />
      </div>
    </div>
  );
};

export default NotFound;
