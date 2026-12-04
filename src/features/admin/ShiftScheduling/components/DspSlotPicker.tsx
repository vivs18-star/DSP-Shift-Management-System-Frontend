import type { Dispatch, SetStateAction } from 'react';

import Button from '@lib/Common/Button';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import type { ScheduleSlotPayload } from '@api/types/shiftSchedule.dto';

type DspOption = { id: string; label: string };

type Props = {
  allowTwoToOne: boolean;
  options: DspOption[];
  slots: ScheduleSlotPayload[];
  onChange: Dispatch<SetStateAction<ScheduleSlotPayload[]>>;
  isDisabled?: boolean;
};

const toSelectOptions = (options: DspOption[]): OptionTypeGlobal[] =>
  options.map((opt) => ({ value: opt.id, label: opt.label }));

export default function DspSlotPicker({
  allowTwoToOne,
  options,
  slots,
  onChange,
  isDisabled = false
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const slotCount = allowTwoToOne ? 2 : 1;
  const selectOptions = toSelectOptions(options);

  const getSlot = (order: 1 | 2) =>
    slots.find((s) => s.slotOrder === order)?.dspId ?? '';

  const setSlot = (order: 1 | 2, dspId: string) => {
    onChange((prev) => {
      const next = prev.filter((s) => s.slotOrder !== order);
      if (dspId) next.push({ slotOrder: order, dspId });
      const otherOrder = order === 1 ? 2 : 1;
      const other = prev.find((s) => s.slotOrder === otherOrder);
      if (other) next.push(other);
      return next.sort((a, b) => a.slotOrder - b.slotOrder);
    });
  };

  const swapOrder = () => {
    onChange((prev) => {
      if (prev.length < 2) return prev;
      return prev.map((s) => ({
        ...s,
        slotOrder: (s.slotOrder === 1 ? 2 : 1) as 1 | 2
      }));
    });
  };

  return (
    <div className="space-y-3">
      {Array.from({ length: slotCount }, (_, i) => {
        const order = (i + 1) as 1 | 2;
        const label =
          order === 1
            ? t('dspSlotPicker.primaryDsp')
            : t('dspSlotPicker.secondaryDsp');
        const selectedId = getSlot(order);
        return (
          <div key={order}>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {label}
            </label>
            <Select
              options={selectOptions}
              value={
                selectOptions.find((opt) => opt.value === selectedId) ?? null
              }
              onChange={(val) => {
                const option = val as OptionTypeGlobal | null;
                setSlot(order, option?.value ?? '');
              }}
              placeholder={t('dspSlotPicker.selectDsp')}
              isClearable
              isDisabled={isDisabled}
              parentClassName="!gap-0 w-full"
              portalRootId={true}
            />
          </div>
        );
      })}
      {allowTwoToOne && slots.length === 2 ? (
        <Button
          type="button"
          variant="none"
          title={t('dspSlotPicker.swapOrder')}
          onClick={swapOrder}
          isDisabled={isDisabled}
          className="text-xs font-medium text-primary hover:underline p-0!"
        />
      ) : null}
    </div>
  );
}
