import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');

describe('HomeVisits presentation contract', () => {
  it('defaults presentation to page and hides DspShiftHubBack only when embedded', () => {
    expect(source).toContain("presentation = 'page'");
    expect(source).toContain(
      "{!dashboard && presentation === 'page' ? <DspShiftHubBack /> : null}"
    );
  });

  it('keeps filters, shift rows, and pagination in the shared implementation', () => {
    expect(source).toContain('<DspShiftListFilters');
    expect(source).toContain('<DspShiftListRow');
    expect(source).toContain('<ServerListPagination');
    expect(source).toContain('sortShiftsForTimeScope');
    expect(source).toContain('const onPageChange = (page: number) => {');
    expect(source).not.toContain('triggerSync()');
  });
});
