import { createContext, useContext } from 'react';

export type ShiftTrackingContextType = {
  startShiftTracking: (shiftId: string) => void;
  stopShiftTracking: (shiftId: string) => void;
};

export const NOOP_SHIFT_TRACKING: ShiftTrackingContextType = {
  startShiftTracking: () => {},
  stopShiftTracking: () => {}
};

export const ShiftTrackingContext =
  createContext<ShiftTrackingContextType | null>(null);

export const useShiftTracking = (): ShiftTrackingContextType => {
  const context = useContext(ShiftTrackingContext);
  if (!context) {
    throw new Error('useShiftTracking must be used inside provider');
  }
  return context;
};

/** Same API as useShiftTracking but no-ops when provider is unavailable (e.g. lazy chunks). */
export const useShiftTrackingSafe = (): ShiftTrackingContextType => {
  const context = useContext(ShiftTrackingContext);
  return context ?? NOOP_SHIFT_TRACKING;
};
