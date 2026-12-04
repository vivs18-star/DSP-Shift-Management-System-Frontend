import { describe, expect, it } from 'vitest';

import { splitAdminMobileNavItems } from './adminMobileNavItems';

import type { SidebarMenuItem } from '@config/sidebarConfig';

const item = (labelKey: string): SidebarMenuItem => ({
  icon: 'home',
  labelKey,
  path: `/${labelKey}`,
  roles: ['ADMIN']
});

describe('splitAdminMobileNavItems', () => {
  it('reserves the first four visible sidebar items for the bottom navigation', () => {
    const items = [
      'dashboard',
      'dspManagement',
      'clients',
      'coordinators',
      'settings'
    ].map(item);

    expect(splitAdminMobileNavItems(items)).toEqual({
      primaryItems: items.slice(0, 4),
      moreItems: items.slice(4)
    });
  });

  it('keeps all visible items in the primary navigation when there are fewer than four', () => {
    const items = ['dashboard', 'clients'].map(item);

    expect(splitAdminMobileNavItems(items)).toEqual({
      primaryItems: items,
      moreItems: []
    });
  });
});
