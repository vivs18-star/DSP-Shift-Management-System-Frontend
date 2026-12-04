import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  isAvailableHoursConflictError,
  parseConflictCurrentHours,
  readClientAvailableHours,
  withExpectedAvailableHours
} from './clientProfileHoursSave';

import type { PatientWritePayload } from '@api/types/patient.admin.dto';

const basePayload: PatientWritePayload = {
  firstName: 'Ann',
  lastName: 'Lee',
  address: '1 Main St',
  dspIds: [],
  availableHours: 20
};

const axiosErrorWith = (status: number, message: string | string[]) => {
  const headers = new AxiosHeaders();
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, null, {
    status,
    statusText: '',
    headers,
    config: { headers },
    data: { message }
  });
};

describe('withExpectedAvailableHours', () => {
  it('sends the loaded balance when the admin changed availableHours', () => {
    expect(withExpectedAvailableHours(basePayload, 12.5)).toEqual({
      ...basePayload,
      expectedAvailableHours: 12.5
    });
  });

  it('omits expectedAvailableHours when the balance was not changed', () => {
    const result = withExpectedAvailableHours(
      { ...basePayload, availableHours: 12.5 },
      12.5
    );
    expect(result).not.toHaveProperty('expectedAvailableHours');
  });

  it('treats sub-cent differences as unchanged', () => {
    const result = withExpectedAvailableHours(
      { ...basePayload, availableHours: 12.501 },
      12.5
    );
    expect(result).not.toHaveProperty('expectedAvailableHours');
  });

  it('omits expectedAvailableHours when no balance was loaded', () => {
    expect(withExpectedAvailableHours(basePayload, null)).not.toHaveProperty(
      'expectedAvailableHours'
    );
  });
});

describe('readClientAvailableHours', () => {
  it('reads wrapped and unwrapped GET /patient/:id payloads', () => {
    expect(readClientAvailableHours({ data: { availableHours: '7.25' } })).toBe(
      7.25
    );
    expect(readClientAvailableHours({ availableHours: 3 })).toBe(3);
    expect(readClientAvailableHours({ data: { availableHours: null } })).toBe(
      null
    );
    expect(readClientAvailableHours(undefined)).toBe(null);
  });
});

describe('available hours conflict', () => {
  const message =
    'Available hours changed since the form was loaded (now 8.50). Reload the client and try again.';

  it('detects the 409 from PUT /patient/:id and reads the current balance', () => {
    const error = axiosErrorWith(409, message);
    expect(isAvailableHoursConflictError(error)).toBe(true);
    expect(parseConflictCurrentHours(error)).toBe(8.5);
  });

  it('ignores other conflicts and other statuses', () => {
    expect(
      isAvailableHoursConflictError(
        axiosErrorWith(409, 'Phone number is already assigned to another client')
      )
    ).toBe(false);
    expect(isAvailableHoursConflictError(axiosErrorWith(400, message))).toBe(
      false
    );
    expect(isAvailableHoursConflictError(new Error(message))).toBe(false);
  });
});
