import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(
  new URL('./TrainingHubScreens.tsx', import.meta.url),
  'utf8'
);
const walkthrough = readFileSync(
  new URL('./DspTrainingWalkthrough.tsx', import.meta.url),
  'utf8'
);

const requiredIds = [
  'main-hero',
  'main-date-chip',
  'main-clock-in-bar',
  'main-announcements',
  'events-calendar-section',
  'events-sync-button',
  'current-shift-empty-section',
  'current-shift-add-time-entry',
  'current-shift-list',
  'current-shift-previous-session',
  'current-shift-notepad',
  'current-shift-checklist',
  'current-shift-ai-summary',
  'current-shift-notes',
  'current-shift-medical-visits',
  'current-shift-review-plans',
  'current-shift-report-incident',
  'current-shift-photo',
  'current-shift-clock-out',
  'training-hub-welcome',
  'training-hub-search',
  'training-hub-categories',
  'training-hub-continue',
  'training-hub-launch',
  'my-tickets-list',
  'my-tickets-open',
  'my-tickets-reply'
];

describe('DSP training screens stay aligned with walkthrough targets', () => {
  it('renders an element for every live walkthrough target', () => {
    for (const id of requiredIds) {
      expect(source, `missing id="${id}"`).toContain(`id="${id}"`);
    }
  });

  it('keeps Current Shift documentation in the live block order', () => {
    const order = [
      'current-shift-notepad',
      'current-shift-checklist',
      'current-shift-ai-summary',
      'current-shift-notes',
      'current-shift-medical-visits',
      'current-shift-review-plans',
      'current-shift-report-incident',
      'current-shift-photo'
    ];
    const indexes = order.map((id) => source.indexOf(`id="${id}"`));
    expect(indexes.every((index) => index > -1)).toBe(true);
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
  });

  it('registers Training Hub and My Tickets modules in the walkthrough', () => {
    expect(walkthrough).toContain("module: 'training-hub'");
    expect(walkthrough).toContain("module: 'my-tickets'");
    expect(walkthrough).toContain('<TrainingHubPanel');
    expect(walkthrough).toContain('<TrainingTicketsPanel');
  });
});
