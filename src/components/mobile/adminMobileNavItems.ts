import type { SidebarMenuItem } from '@config/sidebarConfig';

export const splitAdminMobileNavItems = (items: SidebarMenuItem[]) => ({
  primaryItems: items.slice(0, 4),
  moreItems: items.slice(4)
});
