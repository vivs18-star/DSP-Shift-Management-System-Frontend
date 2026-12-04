import moment from 'moment';

export type ClockOutRequestedTimeErrorKey = 'beforeClockIn' | 'inFuture';

export function getClockOutRequestedTimeErrorKey(
  clockInAt: Date | string | null | undefined,
  requestedEndedAt: Date | string | null | undefined,
  now: Date = new Date()
): ClockOutRequestedTimeErrorKey | null {
  if (!requestedEndedAt) {
    return null;
  }

  const requested = moment(requestedEndedAt);
  if (!requested.isValid()) {
    return null;
  }

  if (clockInAt && requested.isBefore(moment(clockInAt).startOf('minute'))) {
    return 'beforeClockIn';
  }

  if (requested.isAfter(moment(now).endOf('minute'))) {
    return 'inFuture';
  }

  return null;
}

export function getClockOutRequestedTimeErrorMessage(
  clockInAt: Date | string | null | undefined,
  requestedEndedAt: Date | string | null | undefined,
  translate: (key: string) => string,
  now: Date = new Date()
): string | undefined {
  const errorKey = getClockOutRequestedTimeErrorKey(
    clockInAt,
    requestedEndedAt,
    now
  );

  if (errorKey === 'beforeClockIn') {
    return translate('newShift.clockOut.requestedTimeBeforeClockIn');
  }

  if (errorKey === 'inFuture') {
    return translate('newShift.clockOut.requestedTimeInFuture');
  }

  return undefined;
}
