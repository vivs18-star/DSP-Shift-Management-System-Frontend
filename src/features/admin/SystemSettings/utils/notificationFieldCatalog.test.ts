import { describe, expect, it } from 'vitest';

import {
  FALLBACK_NOTIFICATION_FIELD_CATALOG,
  buildNotificationFieldCatalog,
  resolveAvailabilitySection
} from './notificationFieldCatalog';

const apiCatalog = [
  {
    module: 'VISIT',
    label: 'Shift / Time Entry',
    fields: [
      { field: 'notes', label: 'Notes', section: 'Completed Shifts' },
      { field: 'safetyCheck', label: 'Safety Check', section: 'Checklist' }
    ]
  },
  {
    module: 'GROUP',
    label: 'Group',
    fields: [{ field: 'status', label: 'Status', section: 'General' }]
  },
  { module: 'EMPTY', label: 'Empty', fields: [] }
];

describe('buildNotificationFieldCatalog', () => {
  it('uses the API catalog with sections', () => {
    const catalog = buildNotificationFieldCatalog(apiCatalog);
    expect(Object.keys(catalog)).toEqual(['VISIT', 'GROUP']);
    expect(catalog.VISIT.safetyCheck).toEqual({
      label: 'Safety Check',
      section: 'Checklist'
    });
  });

  it('falls back to the bundled catalog when the API returns nothing usable', () => {
    expect(buildNotificationFieldCatalog(undefined)).toBe(
      FALLBACK_NOTIFICATION_FIELD_CATALOG
    );
    expect(buildNotificationFieldCatalog([])).toBe(
      FALLBACK_NOTIFICATION_FIELD_CATALOG
    );
    expect(FALLBACK_NOTIFICATION_FIELD_CATALOG.VISIT.notes.label).toBe('Notes');
    expect(FALLBACK_NOTIFICATION_FIELD_CATALOG.SHIFT).toBeUndefined();
  });
});

describe('resolveAvailabilitySection', () => {
  const catalog = buildNotificationFieldCatalog(apiCatalog);

  it('keeps the stored section of an existing row', () => {
    expect(
      resolveAvailabilitySection(
        catalog,
        'VISIT',
        'notes',
        'Shift Fields',
        'Legacy'
      )
    ).toBe('Shift Fields');
  });

  it('uses the catalog section for new rows, then the legacy label', () => {
    expect(
      resolveAvailabilitySection(catalog, 'VISIT', 'notes', undefined, 'Legacy')
    ).toBe('Completed Shifts');
    expect(
      resolveAvailabilitySection(catalog, 'USER', 'tagId', '', 'Legacy')
    ).toBe('Legacy');
  });
});
