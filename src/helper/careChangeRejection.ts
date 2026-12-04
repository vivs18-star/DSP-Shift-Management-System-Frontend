import { isAxiosError } from 'axios';

import { extractApiErrorMessage } from './permanentSyncRejection';

export const CARE_CHANGE_ACK_REQUIRED_CODE = 'CARE_CHANGE_ACK_REQUIRED';

type CareChangeErrorBody = {
  code?: string;
  eventId?: string;
  clientId?: string;
  acknowledgementId?: string;
  message?:
    | string
    | string[]
    | {
        code?: string;
        message?: string;
        eventId?: string;
        clientId?: string;
        acknowledgementId?: string;
      };
};

export type CareChangeRejectionDetails = {
  code: typeof CARE_CHANGE_ACK_REQUIRED_CODE;
  eventId: string;
  clientId: string;
  acknowledgementId?: string;
  message: string;
};

export class CareChangeClockInError extends Error {
  readonly code = CARE_CHANGE_ACK_REQUIRED_CODE;
  readonly eventId: string;
  readonly clientId: string;
  readonly acknowledgementId?: string;

  constructor(details: CareChangeRejectionDetails) {
    super(details.message);
    this.name = 'CareChangeClockInError';
    this.eventId = details.eventId;
    this.clientId = details.clientId;
    this.acknowledgementId = details.acknowledgementId;
  }
}

export function extractCareChangeRejection(
  err: unknown
): CareChangeRejectionDetails | null {
  if (!isAxiosError(err)) return null;
  if (err.response?.status !== 400) return null;

  const body = err.response?.data as CareChangeErrorBody | undefined;
  if (!body) return null;

  const nested =
    body.message &&
    typeof body.message === 'object' &&
    !Array.isArray(body.message)
      ? body.message
      : null;

  const code = nested?.code ?? body.code;
  const eventId = nested?.eventId ?? body.eventId;
  const clientId = nested?.clientId ?? body.clientId;
  const acknowledgementId =
    nested?.acknowledgementId ?? body.acknowledgementId;
  const message =
    (typeof body.message === 'string' && body.message.trim()) ||
    (typeof nested?.message === 'string' && nested.message.trim()) ||
    extractApiErrorMessage(err);

  if (code !== CARE_CHANGE_ACK_REQUIRED_CODE || !eventId || !clientId) {
    return null;
  }

  return {
    code: CARE_CHANGE_ACK_REQUIRED_CODE,
    eventId: String(eventId),
    clientId: String(clientId),
    acknowledgementId: acknowledgementId ? String(acknowledgementId) : undefined,
    message:
      message ||
      'Acknowledge updated client care information before clocking in.'
  };
}

export const CARE_CHANGE_ACK_REQUIRED_EVENT =
  'rivergrand:care-change-ack-required';

export function notifyCareChangeAckRequired(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CARE_CHANGE_ACK_REQUIRED_EVENT));
}
