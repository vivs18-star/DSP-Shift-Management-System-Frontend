import { describe, expect, it } from 'vitest';

import {
  extractFormTemplateIdFromNotification,
  stripFormTemplateDeepLink
} from './formNotificationDeepLink';

describe('form notification deep links', () => {
  const templateId = '11111111-2222-3333-4444-555555555555';

  it('extracts the assigned template from the notification channel', () => {
    expect(
      extractFormTemplateIdFromNotification({
        channel: `form:${templateId}`
      })
    ).toBe(templateId);
  });

  it('falls back to the message marker', () => {
    expect(
      extractFormTemplateIdFromNotification({
        channel: 'IN_APP',
        message: `New form. <!--rg-form-template:${templateId}-->`
      })
    ).toBe(templateId);
  });

  it('rejects malformed identifiers', () => {
    expect(
      extractFormTemplateIdFromNotification({ channel: 'form:not-a-uuid' })
    ).toBeNull();
  });

  it('strips the hidden template marker from display text', () => {
    expect(
      stripFormTemplateDeepLink(
        `"Daily Log" is available. <!--rg-form-template:${templateId}-->`
      )
    ).toBe('"Daily Log" is available.');
  });
});
