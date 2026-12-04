import {
  useCreateMedicationLogEntry,
  useDeleteMedicationLogEntry,
  useMedicationSupportEntries,
  useUpdateMedicationLogEntry
} from '@api/medicationSupport';
import { MedicationLogForm } from '@features/MedicationSupport/MedicationLogForm';

type Props = {
  patientId: string;
  dspName: string;
};

export function MedicationSupportShiftPanel({ patientId, dspName }: Props) {
  // No date: the API resolves "today" in the medication-log time zone. A
  // browser-side `toISOString()` day is UTC and drifts after evening hours.
  const {
    data: dayLog,
    isLoading,
    refetch
  } = useMedicationSupportEntries(patientId);
  const createEntry = useCreateMedicationLogEntry(patientId);
  const updateEntry = useUpdateMedicationLogEntry(patientId);
  const deleteEntry = useDeleteMedicationLogEntry(patientId);

  return (
    <div className="mt-4 border-t border-border pt-4">
      <MedicationLogForm
        dayLog={dayLog}
        isLoading={isLoading}
        defaultByName={dspName}
        byNameReadOnly
        compact
        isSaving={
          createEntry.isPending ||
          updateEntry.isPending ||
          deleteEntry.isPending
        }
        onSubmitEntry={async (payload) => {
          await createEntry.mutateAsync(payload);
          await refetch();
        }}
        onUpdateEntry={async (entryId, payload) => {
          await updateEntry.mutateAsync({ entryId, payload });
          await refetch();
        }}
        onDeleteEntry={async (entryId) => {
          await deleteEntry.mutateAsync(entryId);
          await refetch();
        }}
      />
    </div>
  );
}
