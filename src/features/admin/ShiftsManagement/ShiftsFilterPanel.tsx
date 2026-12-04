import { useEffect, useRef } from 'react';

import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { IPatient } from '@api/types/patient.dto';
import { useGetPatientList } from '@api/patient';
import { useGetUserList } from '@api/user';
import { SHIFT_STATUS } from '@constant/index';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import { CLASSIFICATION_FILTER_OPTIONS } from './shiftManagementShared';

export interface ShiftsFilterValues {
  dspId: OptionTypeGlobal | null;
  clientId: OptionTypeGlobal | null;
  classification: OptionTypeGlobal | null;
  status: OptionTypeGlobal | null;
  startDate: Date | null;
  endDate: Date | null;
}

export const emptyShiftsFilterValues = (): ShiftsFilterValues => ({
  dspId: null,
  clientId: null,
  classification: null,
  status: null,
  startDate: null,
  endDate: null
});

interface ShiftsFilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  draft: ShiftsFilterValues;
  onDraftChange: (next: ShiftsFilterValues) => void;
  onApply: () => void;
  onClear: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}

const ShiftsFilterPanel = ({
  isOpen,
  onClose,
  draft,
  onDraftChange,
  onApply,
  onClear,
  anchorRef
}: ShiftsFilterPanelProps) => {
  const { t } = useTranslation('shiftsManagement');
  const panelRef = useRef<HTMLDivElement>(null);

  const { data: userData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 1000
  });
  const dspOptions =
    userData?.rows
      ?.map((user: Partial<UserDTO>) => ({
        label: combineName({ names: [user.firstName, user.lastName] }),
        value: user.id!
      }))
      .filter((option) => Boolean(option.value)) ?? [];

  const { data: clientsData } = useGetPatientList({
    limit: 1000,
    optionsOnly: true
  });
  const clientOptions =
    ((clientsData as unknown as IPatient[]) || [])?.map((client) => ({
      label: combineName({ names: [client.firstName, client.lastName] }),
      value: client.id!
    })) ?? [];

  const statusOptions: OptionTypeGlobal[] = [
    { value: SHIFT_STATUS.RUNNING, label: t('filters.statusInProgress') },
    { value: SHIFT_STATUS.COMPLETED, label: t('filters.statusCompleted') },
    { value: SHIFT_STATUS.APPROVED, label: t('filters.statusApproved') },
    { value: SHIFT_STATUS.REJECTED, label: t('filters.statusRejected') }
  ];

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      if (
        target.closest('.react-datepicker') ||
        target.closest('[class*="menu"]')
      ) {
        return;
      }
      onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [anchorRef, isOpen, onClose]);

  if (!isOpen) return null;

  const setField = <K extends keyof ShiftsFilterValues>(
    key: K,
    value: ShiftsFilterValues[K]
  ) => {
    onDraftChange({ ...draft, [key]: value });
  };

  return (
    <div
      ref={panelRef}
      className="absolute right-0 z-20 mt-2 w-[min(100vw-2rem,520px)] rounded-xl border border-border bg-card p-5 shadow-dropdown"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label={t('filters.dsp')}
          placeholder={t('filters.selectDsp')}
          options={dspOptions}
          value={draft.dspId}
          onChange={(val) => setField('dspId', (val as OptionTypeGlobal) ?? null)}
          isClearable
        />
        <Select
          label={t('filters.client')}
          placeholder={t('filters.selectClient')}
          options={clientOptions}
          value={draft.clientId}
          onChange={(val) =>
            setField('clientId', (val as OptionTypeGlobal) ?? null)
          }
          isClearable
        />
        <Select
          label={t('filters.classification')}
          placeholder={t('filters.selectClassification')}
          options={CLASSIFICATION_FILTER_OPTIONS}
          value={draft.classification}
          onChange={(val) =>
            setField('classification', (val as OptionTypeGlobal) ?? null)
          }
          isClearable
        />
        <Select
          label={t('filters.status')}
          placeholder={t('filters.selectStatus')}
          options={statusOptions}
          value={draft.status}
          onChange={(val) => setField('status', (val as OptionTypeGlobal) ?? null)}
          isClearable
        />
        <div>
          <span className="fieldLabelRG">{t('filters.startDate')}</span>
          <CustomDatePicker
            selected={draft.startDate}
            onChange={(date) => {
              const next =
                date instanceof Date ? date : date ? new Date(date) : null;
              setField('startDate', next);
            }}
            placeholderText={t('filters.selectDate')}
            isClearable
          />
        </div>
        <div>
          <span className="fieldLabelRG">{t('filters.endDate')}</span>
          <CustomDatePicker
            selected={draft.endDate}
            onChange={(date) => {
              const next =
                date instanceof Date ? date : date ? new Date(date) : null;
              setField('endDate', next);
            }}
            placeholderText={t('filters.selectDate')}
            minDate={draft.startDate ?? undefined}
            isClearable
          />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap sm:flex-nowrap justify-end items-center gap-3 border-t border-border pt-4">
        <Button
          variant="outline"
          title={t('filters.clearFilter')}
          onClick={onClear}
          type="button"
          className="rounded-10px px-6 sm:py-3.5 w-full sm:w-auto min-w-[140px]"
        />
        <Button
          variant="filled"
          title={t('filters.applyFilter')}
          onClick={onApply}
          type="button"
          className="rounded-10px px-6 sm:py-3.5 w-full sm:w-auto min-w-[140px]"
        />
      </div>
    </div>
  );
};

export default ShiftsFilterPanel;
