// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { scrollClockOutModalErrorIntoView } from './scrollClockOutModalError';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';
import type { UseFormReturn } from 'react-hook-form';

function mockMethods(
  errors: Partial<Record<keyof NewShiftFormSchemaType, { message: string }>>
): UseFormReturn<NewShiftFormSchemaType> {
  return {
    getFieldState: (field: keyof NewShiftFormSchemaType) => ({
      invalid: Boolean(errors[field]),
      isDirty: false,
      isTouched: false,
      isValidating: false,
      error: errors[field]
    })
  } as UseFormReturn<NewShiftFormSchemaType>;
}

describe('scrollClockOutModalErrorIntoView', () => {
  it('scrolls and focuses the acknowledgement section for attestation errors', () => {
    document.body.innerHTML = `
      <div data-clock-out-modal>
        <div id="clock-out-shift-summary"></div>
        <section id="clock-out-acknowledgement" tabindex="-1">
          <input type="checkbox" id="clock-out-acknowledgement-attestation" />
        </section>
      </div>
    `;
    const ack = document.getElementById('clock-out-acknowledgement')!;
    ack.scrollIntoView = vi.fn();
    const focusSpy = vi.spyOn(ack, 'focus');

    scrollClockOutModalErrorIntoView(
      mockMethods({
        attestation: { message: 'Please check and sign acknowledgement' }
      }),
      ['notes', 'attestation', 'attestationName', 'signature']
    );

    expect(ack.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center'
    });
    expect(focusSpy).toHaveBeenCalled();
  });

  it('prefers the first invalid field in order (notes before acknowledgement)', () => {
    document.body.innerHTML = `
      <div data-clock-out-modal>
        <textarea id="clock-out-shift-summary"></textarea>
        <section id="clock-out-acknowledgement"></section>
      </div>
    `;
    const notes = document.getElementById('clock-out-shift-summary')!;
    const ack = document.getElementById('clock-out-acknowledgement')!;
    notes.scrollIntoView = vi.fn();
    ack.scrollIntoView = vi.fn();

    scrollClockOutModalErrorIntoView(
      mockMethods({
        notes: { message: 'too short' },
        attestation: { message: 'Please check and sign acknowledgement' }
      }),
      ['notes', 'attestation', 'attestationName', 'signature']
    );

    expect(notes.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(ack.scrollIntoView).not.toHaveBeenCalled();
  });
});
