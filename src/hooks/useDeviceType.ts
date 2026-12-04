import { useEffect, useState } from 'react';

import { DeviceType } from '@constant/index';

function resolveDeviceType(width: number): (typeof DeviceType)[keyof typeof DeviceType] {
  if (width <= 639) {
    return DeviceType.MOBILE;
  }
  if (width <= 767) {
    return DeviceType.MOBILE_HORIZONTAL;
  }
  if (width <= 1023) {
    return DeviceType.TABLET;
  }
  if (width <= 1279) {
    return DeviceType.TABLET_BIGGER;
  }
  return DeviceType.DESKTOP;
}

export function useDeviceType() {
  const [deviceType, setDeviceType] = useState(() =>
    typeof window === 'undefined'
      ? DeviceType.DESKTOP
      : resolveDeviceType(window.innerWidth)
  );

  const checkDeviceType = () => {
    const width = window.innerWidth;
    setDeviceType(resolveDeviceType(width));
  };

  useEffect(() => {
    checkDeviceType(); // run on mount
    window.addEventListener('resize', checkDeviceType);

    return () => {
      window.removeEventListener('resize', checkDeviceType);
    };
  }, []);

  return deviceType;
}
