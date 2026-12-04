export const SHIFT_INCIDENT_KEYS_NAME = {
  LIST: 'shiftIncidentList'
};

export const shiftIncidentQueryKeyMap = {
  listForShift: (shiftId: string) =>
    [SHIFT_INCIDENT_KEYS_NAME.LIST, shiftId] as const
};
