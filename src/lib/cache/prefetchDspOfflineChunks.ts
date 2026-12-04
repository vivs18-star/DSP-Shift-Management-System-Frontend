/**
 * Warm lazy route chunks while online so DSP shift flows survive going offline.
 * Current Shift is a separate file. Clock-in navigates to it after the address
 * step, so it must already be on the device or that navigation fails offline.
 */
export function prefetchDspOfflineChunks(): void {
  if (!navigator.onLine) return;

  void import('@pages/Caregiver/CurrentShift');
  void import('@pages/Caregiver/QueuedShiftPage');
  void import('@pages/Caregiver/HomeVisit');
  void import('@pages/Common/Dashboard');
  void import('@pages/Caregiver/ActionCenter');
  void import('@pages/Caregiver/Forms');
}
