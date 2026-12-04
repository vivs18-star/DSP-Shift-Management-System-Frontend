import { describe, expect, it } from 'vitest';

import {
  clientChecklistJobPath,
  extractClientChecklistJobFromNotification
} from './clientChecklistJobDeepLink';

const CLIENT_ID = '12345678-1234-1234-1234-123456789abc';
const JOB_ID = 'abcdefab-cdef-abcd-efab-cdefabcdefab';

describe('clientChecklistJobDeepLink', () => {
  it('builds the client edit path with the job query param', () => {
    expect(clientChecklistJobPath(CLIENT_ID, JOB_ID)).toBe(
      `/admin/client-management/${CLIENT_ID}/edit?checklistJob=${JOB_ID}`
    );
  });

  it('parses the backend notification channel', () => {
    expect(
      extractClientChecklistJobFromNotification({
        channel: `ccj:${CLIENT_ID}:${JOB_ID}`
      })
    ).toEqual({ clientId: CLIENT_ID, jobId: JOB_ID });
  });

  it('ignores other channels and malformed ids', () => {
    expect(
      extractClientChecklistJobFromNotification({ channel: `st:${JOB_ID}` })
    ).toBeNull();
    expect(
      extractClientChecklistJobFromNotification({ channel: 'ccj:abc:def' })
    ).toBeNull();
    expect(extractClientChecklistJobFromNotification({})).toBeNull();
  });
});
