import { useGetSystemConfigByCategory } from '@api/systemConfig';
import usePermission from '@hooks/usePermission';

import type { SystemConfigItem } from '@api/types/systemConfig.dto';

interface HoursPoolsTabProps {
  description?: string;
}

const HoursPoolsTab = ({ description }: HoursPoolsTabProps) => {
  const perm = usePermission('SETTINGS');
  const { data: itemsRaw, isLoading } =
    useGetSystemConfigByCategory('HOURS_POOL');
  const items = itemsRaw as SystemConfigItem[] | undefined;

  if (isLoading) {
    return (
      <div className="p-4 text-sm text-muted-foreground">Loading pools...</div>
    );
  }

  return (
    <div>
      {description && (
        <p className="text-sm text-muted-foreground mb-4">{description}</p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2 px-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                Pool Name
              </th>
              <th className="py-2 px-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                Internal Key
              </th>
              <th className="py-2 px-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                Ratio
              </th>
              <th className="py-2 px-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                eXPRES Code
              </th>
              <th className="py-2 px-3 font-semibold text-muted-foreground uppercase text-xs tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {items?.map((item) => (
              <tr key={item.id} className="border-b border-border/50">
                <td className="py-3 px-3 font-medium text-foreground">
                  {item.label}
                </td>
                <td className="py-3 px-3">
                  <code className="px-1.5 py-0.5 bg-muted rounded text-xs">
                    {item.metadata?.key ?? '—'}
                  </code>
                </td>
                <td className="py-3 px-3 text-muted-foreground">
                  {(item.metadata?.ratioLabel as string) ?? '—'}
                </td>
                <td className="py-3 px-3">
                  <code className="px-1.5 py-0.5 bg-muted rounded text-xs font-semibold">
                    {(item.metadata?.eXPRESCode as string) ?? '—'}
                  </code>
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      item.isActive
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                    }`}
                  >
                    {item.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
            {(!items || items.length === 0) && (
              <tr>
                <td
                  colSpan={5}
                  className="py-6 text-center text-muted-foreground"
                >
                  No hours pools configured. They will be auto-seeded on first
                  access.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!perm.canView && (
        <p className="text-sm text-muted-foreground mt-4">
          You do not have permission to manage settings.
        </p>
      )}
    </div>
  );
};

export default HoursPoolsTab;
