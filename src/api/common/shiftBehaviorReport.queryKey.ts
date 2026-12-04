export const SHIFT_BEHAVIOR_REPORT_KEYS_NAME = {
  LIST: 'shiftBehaviorReportList'
};

export const shiftBehaviorReportQueryKeyMap = {
  listForShift: (shiftId: string) =>
    [SHIFT_BEHAVIOR_REPORT_KEYS_NAME.LIST, shiftId] as const
};
