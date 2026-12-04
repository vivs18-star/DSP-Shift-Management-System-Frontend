import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');

describe('NewShift Current Shift documentation order', () => {
  it('resolves org settings into flex order on the current-shift page', () => {
    expect(source).toContain('resolveDspViewBlockOrder');
    expect(source).toContain('buildDspViewFlexOrder');
    expect(source).toContain('dspViewFlexOrder');
    expect(source).toContain('systemSettings?.dspViewBlockOrder');
  });

  it('does not hardcode documentation CSS order-10 through order-16', () => {
    expect(source).not.toContain("'order-10'");
    expect(source).not.toContain('"order-10"');
    expect(source).not.toContain('order-10 ');
    expect(source).not.toContain("&& 'order-10'");
    expect(source).not.toContain('&& "order-10"');
    expect(source).not.toContain('order-11');
    expect(source).not.toContain('order-12');
    expect(source).not.toContain('order-13');
    expect(source).not.toContain('order-14');
    expect(source).not.toContain('order-15');
    expect(source).not.toContain('order-16');
  });

  it('applies inline order for each documentation block', () => {
    expect(source).toContain('dspViewFlexOrder.notepad');
    expect(source).toContain('dspViewFlexOrder.carePlan');
    expect(source).toContain('dspViewFlexOrder.aiSummary');
    expect(source).toContain('dspViewFlexOrder.shiftNotes');
    expect(source).toContain('dspViewFlexOrder.medicalProfessionalVisits');
    expect(source).toContain('dspViewFlexOrder.reviewPlans');
    expect(source).toContain('dspViewFlexOrder.reportIncident');
    expect(source).toContain('dspViewFlexOrder.photo');
  });
});
