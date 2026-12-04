import { useMemo } from 'react';

import { useGetPatientChecklistItems } from '@api/patient';
import {
  parseCarePlanLabelText,
  parseClientChecklistRows
} from '@features/admin/Clients/utils/clientChecklistItems';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useTranslation } from 'react-i18next';

type ChecklistListItem = { id: string; label: string };

/** Splits `GET /patient/:id/checklist-items` rows into the tab's two lists. */
export const toClientChecklistLists = (
  carePlanLabels: unknown
): { careSupports: ChecklistListItem[]; other: ChecklistListItem[] } => {
  const { carePlanItems, otherChecklistItems } =
    parseClientChecklistRows(carePlanLabels);
  const toItem = (row: { id: string; label: unknown }) => ({
    id: row.id,
    label: parseCarePlanLabelText(row.label)
  });
  return {
    careSupports: carePlanItems.map(toItem),
    other: otherChecklistItems.map(toItem)
  };
};

const ChecklistSection = ({
  title,
  items,
  emptyText
}: {
  title: string;
  items: ChecklistListItem[];
  emptyText: string;
}) => (
  <div className="bg-card border border-border rounded-[10px] p-[12px] md:p-[20px] flex flex-col gap-3">
    <h3 className="text-[14px] font-semibold text-grey500">{title}</h3>
    {items.length === 0 ? (
      <p className="text-[12px] text-grey400">{emptyText}</p>
    ) : (
      <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
        {items.map((item) => (
          <li
            key={item.id}
            className="px-3 py-2.5 text-sm font-medium text-foreground bg-card"
          >
            {item.label}
          </li>
        ))}
      </ul>
    )}
  </div>
);

/** DSP client detail: read-only Care Supports Checklist tab. */
const ClientChecklistTab = ({ clientId }: { clientId: string }) => {
  const { t } = useTranslation('dsp');
  const { data, isLoading, isError } = useGetPatientChecklistItems(
    clientId,
    Boolean(clientId)
  );

  const lists = useMemo(
    () => toClientChecklistLists(data?.carePlanLabels),
    [data]
  );

  if (isLoading) {
    return (
      <div className="relative min-h-[200px]">
        <SectionLoader className="bg-card/90" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="p-5 text-center text-muted-foreground">
        {t('clientDetail.checklist.loadFailed')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5 mb-5">
      <ChecklistSection
        title={t('clientDetail.checklist.careSupports')}
        items={lists.careSupports}
        emptyText={t('clientDetail.checklist.noCareSupports')}
      />
      <ChecklistSection
        title={t('clientDetail.checklist.other')}
        items={lists.other}
        emptyText={t('clientDetail.checklist.noOther')}
      />
    </div>
  );
};

export default ClientChecklistTab;
