import { describe, expect, it } from 'vitest';

import { isEmergencyPlanPdfFile } from './emergencyPlanPdf';

function fakeFile(name: string, type: string, size = 12): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe('isEmergencyPlanPdfFile', () => {
  it('accepts application/pdf', () => {
    expect(
      isEmergencyPlanPdfFile(fakeFile('plan.pdf', 'application/pdf'))
    ).toBe(true);
  });

  it('accepts empty mime with .pdf extension', () => {
    expect(isEmergencyPlanPdfFile(fakeFile('plan.pdf', ''))).toBe(true);
  });

  it('rejects png', () => {
    expect(isEmergencyPlanPdfFile(fakeFile('plan.png', 'image/png'))).toBe(
      false
    );
  });

  it('rejects jpeg renamed to .pdf', () => {
    expect(isEmergencyPlanPdfFile(fakeFile('fake.pdf', 'image/jpeg'))).toBe(
      false
    );
  });

  it('rejects docx', () => {
    expect(
      isEmergencyPlanPdfFile(
        fakeFile(
          'plan.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
      )
    ).toBe(false);
  });

  it('rejects txt', () => {
    expect(isEmergencyPlanPdfFile(fakeFile('notes.txt', 'text/plain'))).toBe(
      false
    );
  });

  it('rejects null/undefined', () => {
    expect(isEmergencyPlanPdfFile(null)).toBe(false);
    expect(isEmergencyPlanPdfFile(undefined)).toBe(false);
  });
});
