import { describe, expect, it } from 'vitest';

import i18n from '@/i18n';

const MANAGE_KEYS = [
  'viewCurrentDashboards.openButton',
  'viewCurrentDashboards.title',
  'viewCurrentDashboards.byRole',
  'viewCurrentDashboards.byUser',
  'viewCurrentDashboards.searchUsers',
  'viewCurrentDashboards.returnToCurrentView',
  'viewCurrentDashboards.pickSomething',
  'viewCurrentDashboards.noRoles',
  'viewCurrentDashboards.noUsers',
  'viewCurrentDashboards.customizeTarget',
  'viewCurrentDashboards.saveRoleSuccess',
  'viewCurrentDashboards.saveUserSuccess',
  'viewCurrentDashboards.resetUserSuccess',
  'layoutEditor.title',
  'layoutEditor.cancel',
  'layoutEditor.saveError'
];

describe('View current dashboards copy', () => {
  it.each(['en', 'es', 'ru'] as const)(
    'ships its own %s translation for every manage-dashboards key',
    (lng) => {
      const bundle = i18n.getResourceBundle(lng, 'dashboard') as Record<
        string,
        unknown
      >;
      const resolve = (key: string): unknown =>
        key
          .split('.')
          .reduce<unknown>(
            (node, part) =>
              node !== null && typeof node === 'object'
                ? (node as Record<string, unknown>)[part]
                : undefined,
            bundle
          );
      const missing = MANAGE_KEYS.filter((key) => {
        const value = resolve(key);
        return typeof value !== 'string' || value.trim() === '';
      });
      expect(missing, `${lng}:dashboard`).toEqual([]);
    }
  );

  it('interpolates the target label in the save button for ru', () => {
    const t = i18n.getFixedT('ru', 'dashboard');
    expect(
      t('viewCurrentDashboards.saveForRole', { label: 'Администратор' })
    ).toContain('Администратор');
  });
});
