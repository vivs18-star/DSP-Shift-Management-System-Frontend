export const CARE_CHANGE_ACK_KEYS_NAME = 'care-change-acknowledgements';

export const careChangeAckQueryKeyMap = {
  pending: (clientId?: string) =>
    clientId
      ? ([CARE_CHANGE_ACK_KEYS_NAME, 'pending', clientId] as const)
      : ([CARE_CHANGE_ACK_KEYS_NAME, 'pending'] as const),
  clientEvents: (clientId: string) =>
    [CARE_CHANGE_ACK_KEYS_NAME, 'client-events', clientId] as const,
  engagement: (eventId: string) =>
    [CARE_CHANGE_ACK_KEYS_NAME, 'engagement', eventId] as const
};
