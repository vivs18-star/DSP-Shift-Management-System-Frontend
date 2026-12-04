import axios from 'axios';
import { describe, expect, it } from 'vitest';

import {
  CARE_CHANGE_ACK_REQUIRED_CODE,
  extractCareChangeRejection
} from './careChangeRejection';

describe('extractCareChangeRejection', () => {
  it('parses structured 400 care-change gate response', () => {
    const err = new axios.AxiosError(
      'Bad Request',
      '400',
      undefined,
      undefined,
      {
        status: 400,
        data: {
          message: {
            code: CARE_CHANGE_ACK_REQUIRED_CODE,
            eventId: 'event-1',
            clientId: 'client-1',
            acknowledgementId: 'ack-1',
            message: 'Acknowledge before clocking in.'
          }
        },
        statusText: 'Bad Request',
        headers: {},
        config: { headers: {} } as never
      }
    );

    expect(extractCareChangeRejection(err)).toEqual({
      code: CARE_CHANGE_ACK_REQUIRED_CODE,
      eventId: 'event-1',
      clientId: 'client-1',
      acknowledgementId: 'ack-1',
      message: 'Acknowledge before clocking in.'
    });
  });
});
