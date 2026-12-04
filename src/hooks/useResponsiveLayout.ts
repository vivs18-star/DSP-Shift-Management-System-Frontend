import { DeviceType } from '@constant/index';

import { useDeviceType } from './useDeviceType';

/** Phone + small tablet: prefer grid/cards and simplified chrome. */
export function isMobileLayout(deviceType: string) {
  return (
    deviceType === DeviceType.MOBILE ||
    deviceType === DeviceType.MOBILE_HORIZONTAL ||
    deviceType === DeviceType.TABLET
  );
}

/** Phone-only layout aligned to Figma dsps_homescreen (≤767px). */
export function isPhoneLayout(deviceType: string) {
  return (
    deviceType === DeviceType.MOBILE ||
    deviceType === DeviceType.MOBILE_HORIZONTAL
  );
}

/** Below desktop sidebar width: drawer nav + compact header. */
export function isBelowDesktopSidebar(deviceType: string) {
  return deviceType !== DeviceType.DESKTOP;
}

export function useResponsiveLayout() {
  const deviceType = useDeviceType();

  return {
    deviceType,
    isMobileLayout: isMobileLayout(deviceType),
    isPhoneLayout: isPhoneLayout(deviceType),
    isDrawerSidebar: isBelowDesktopSidebar(deviceType),
    isCompactHeader: isBelowDesktopSidebar(deviceType)
  };
}
