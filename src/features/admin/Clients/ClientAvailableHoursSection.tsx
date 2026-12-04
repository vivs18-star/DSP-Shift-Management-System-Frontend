import { useState } from 'react';

import {
  useAddClientHours,
  useGetClientHoursBalance,
  useRemoveClientHours
} from '@api/patient';
import { PatientHoursBalanceSummary } from '@api/types/patient.admin.dto';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';

import { showToast } from '@/helper';

import { formatHours } from './clientHoursHistory.constants';
import ClientHoursHistoryModal from './ClientHoursHistoryModal';

interface ClientAvailableHoursSectionProps {
  clientId: string;
  clientName?: string;
  currentBalance?: number | null;
  canViewHistory: boolean;
  canAddHours: boolean;
  canRemove: boolean;
  embedded?: boolean;
}

type AdjustModalMode = 'add' | 'remove' | null;

function asBalanceSummary(
  value: unknown
): PatientHoursBalanceSummary | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if (!('months' in value) || !Array.isArray(value.months)) return undefined;
  return value as PatientHoursBalanceSummary;
}

const ClientAvailableHoursSection = ({
  clientId,
  clientName,
  currentBalance,
  canViewHistory,
  canAddHours,
  canRemove,
  embedded = false
}: ClientAvailableHoursSectionProps) => {
  const [adjustModal, setAdjustModal] = useState<AdjustModalMode>(null);
  const [hoursLogOpen, setHoursLogOpen] = useState(false);
  const [hoursInput, setHoursInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(
    undefined
  );

  const addMutation = useAddClientHours(clientId);
  const removeMutation = useRemoveClientHours(clientId);
  const { data: balanceRaw } = useGetClientHoursBalance(
    clientId,
    selectedMonth
  );
  const balanceSummary = asBalanceSummary(balanceRaw);

  const closeAdjustModal = () => {
    setAdjustModal(null);
    setHoursInput('');
    setNoteInput('');
  };

  const handleAdjustSubmit = async () => {
    const hours = Number(hoursInput);
    if (!hours || hours <= 0) {
      showToast('Enter a valid allocation amount', 'ERROR');
      return;
    }

    try {
      if (adjustModal === 'add') {
        await addMutation.mutateAsync({
          hours,
          month: selectedMonth,
          note: noteInput.trim() || undefined
        });
        showToast('Allocation added successfully', 'SUCCESS');
      } else if (adjustModal === 'remove') {
        await removeMutation.mutateAsync({
          hours,
          month: selectedMonth,
          note: noteInput.trim() || undefined
        });
        showToast('Allocation removed successfully', 'SUCCESS');
      }
      closeAdjustModal();
    } catch {
      // toast handled by mutation layer when showToast is enabled
    }
  };

  const showControls = canAddHours || canRemove;
  if (!canViewHistory && !showControls) return null;

  const monthOptions = (balanceSummary?.months ?? []).map((month) => ({
    label: month,
    value: month
  }));

  const activeMonth = balanceSummary?.month ?? selectedMonth ?? 'Current month';
  const rgAllocatedBalance =
    balanceSummary?.rgAllocatedBalance ?? currentBalance ?? null;
  const clientTotalAllocatedHours =
    balanceSummary?.clientTotalAllocatedHours ?? null;

  return (
    <div className="rounded-lg border border-border bg-muted/20 p-5 space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        {!embedded ? (
          <div>
            <h4 className="text-base font-semibold text-foreground">
              Available allocation management
            </h4>
            <p className="text-sm text-muted-foreground mt-1">
              Manage and track this client&apos;s allocations.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Manage and track this client&apos;s allocations.
          </p>
        )}
        <div className="w-full sm:w-auto sm:min-w-[180px]">
          <Select
            label=""
            placeholder="Select month"
            options={monthOptions}
            value={
              monthOptions.find(
                (option) =>
                  option.value === (selectedMonth ?? balanceSummary?.month)
              ) ?? null
            }
            onChange={(option) =>
              setSelectedMonth(
                (option as { value?: string } | null)?.value ?? undefined
              )
            }
            isClearable={false}
            portalRootId="client-form-root"
          />
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-10px border border-border bg-card px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Month
          </dt>
          <dd className="mt-1 text-base font-semibold text-foreground">
            {activeMonth}
          </dd>
        </div>
        <div className="rounded-10px border border-border bg-card px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            RG Allocated Balance
          </dt>
          <dd className="mt-1 text-base font-semibold text-foreground">
            {formatHours(rgAllocatedBalance)} hrs
          </dd>
        </div>
        <div className="rounded-10px border border-border bg-card px-4 py-3">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Client Total Allocated
          </dt>
          <dd className="mt-1 text-base font-semibold text-foreground">
            {formatHours(clientTotalAllocatedHours)} hrs
          </dd>
        </div>
      </dl>

      {(canViewHistory || showControls) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {canAddHours && (
            <Button
              type="button"
              variant="filled"
              className="py-2!"
              onClick={() => setAdjustModal('add')}
            >
              Add allocation
            </Button>
          )}
          {canRemove && (
            <Button
              type="button"
              variant="outline"
              className="py-2!"
              onClick={() => setAdjustModal('remove')}
            >
              Remove allocation
            </Button>
          )}
          {canViewHistory && (
            <Button
              type="button"
              variant="none"
              className="py-2! text-primary sm:ml-auto"
              onClick={() => setHoursLogOpen(true)}
            >
              View adjustment log
            </Button>
          )}
        </div>
      )}

      <ClientHoursHistoryModal
        isOpen={hoursLogOpen}
        onClose={() => setHoursLogOpen(false)}
        clientId={clientId}
        clientName={clientName}
        month={selectedMonth}
      />

      <Modal
        isOpen={adjustModal !== null}
        onClose={closeAdjustModal}
        title={adjustModal === 'add' ? 'Add allocation' : 'Remove allocation'}
        id="client-form-root"
      >
        <div className="space-y-4 p-1">
          <InputField
            name="adjustHours"
            type="number"
            label="Amount"
            placeholder="Enter amount"
            value={hoursInput}
            onChange={(e) => setHoursInput(e.target.value)}
          />
          <div className="flex flex-col gap-2">
            <label className="text-muted-foreground text-sm font-medium">
              Note (optional)
            </label>
            <textarea
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              rows={2}
              placeholder="Reason for adjustment"
              className="w-full py-3 px-4 border border-solid border-border rounded-14px text-sm text-muted-foreground bg-card min-h-[72px] placeholder:text-muted-foreground focus:outline-1 focus:outline-primary resize-y"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeAdjustModal}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="filled"
              onClick={handleAdjustSubmit}
              isLoading={addMutation.isPending || removeMutation.isPending}
              isDisabled={addMutation.isPending || removeMutation.isPending}
            >
              {adjustModal === 'add' ? 'Add' : 'Remove'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ClientAvailableHoursSection;
