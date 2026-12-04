import { describe, expect, it } from 'vitest';

import { formatNotificationForDisplay } from './notificationFormat';

describe('formatNotificationForDisplay', () => {
  const templateId = '11111111-2222-3333-4444-555555555555';

  it('hides form template deep-link markers from the message', () => {
    const { message } = formatNotificationForDisplay({
      title: 'New Form Available',
      event: 'FORM_ASSIGNED',
      message: `"Shift Notes" is available for you to complete. <!--rg-form-template:${templateId}-->`
    });

    expect(message).toBe('"Shift Notes" is available for you to complete.');
    expect(message).not.toContain('<!--');
    expect(message).not.toContain(templateId);
  });
});
