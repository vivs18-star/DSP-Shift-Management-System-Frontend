import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');

describe('CurrentShift idle branch embeds HomeVisits', () => {
  it('imports HomeVisits and renders it embedded when no running visit', () => {
    expect(source).toContain(
      "import HomeVisits from '@features/Caregiver/HomeVisits';"
    );
    const idleBranchIndex = source.indexOf('if (!isRunning || !activeVisitId)');
    const embeddedListIndex = source.indexOf(
      '<HomeVisits presentation="embedded" />'
    );
    const runningBranchIndex = source.indexOf('<NewShift');

    expect(idleBranchIndex).toBeGreaterThan(-1);
    expect(embeddedListIndex).toBeGreaterThan(idleBranchIndex);
    expect(runningBranchIndex).toBeGreaterThan(embeddedListIndex);
  });

  it('keeps the running branch on NewShift page presentation with ongoing context', () => {
    expect(source).toContain('<NewShift');
    expect(source).toContain('presentation="page"');
    expect(source).toContain('isOngoingContext');
  });
});
