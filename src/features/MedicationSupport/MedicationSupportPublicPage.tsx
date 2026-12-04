import { useMemo, useState } from 'react';

import {
  useCreateMedSupportPublicEntry,
  useCreateMedSupportPublicSession,
  useDeleteMedSupportPublicEntry,
  useMedSupportPublicToday,
  useUpdateMedSupportPublicEntry
} from '@api/medicationSupport';
import { formatMedicationLogDate } from '@features/MedicationSupport/medicationLogDate';
import {
  MedicationLogForm,
  renderNameSignatureDataUrl
} from '@features/MedicationSupport/MedicationLogForm';
import { getCurrentDateISO } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import { isAxiosError } from 'axios';
import { useParams } from 'react-router-dom';

import type { MedicationSignerRole } from '@api/types/medicationSupport.dto';

const ROLE_OPTIONS: { value: MedicationSignerRole; label: string }[] = [
  { value: 'FAMILY', label: 'Family' },
  { value: 'INTERNAL_DSP', label: 'Internal DSP' },
  { value: 'EXTERNAL_DSP', label: 'External DSP' }
];

export default function MedicationSupportPublicPage() {
  const { token } = useParams<{ token: string }>();
  const accessToken = token ?? '';

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [clientFirstName, setClientFirstName] = useState('');
  const [signerName, setSignerName] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<MedicationSignerRole>('EXTERNAL_DSP');
  const [logDate, setLogDate] = useState(() => getCurrentDateISO());

  const createSession = useCreateMedSupportPublicSession();
  const {
    data: dayLog,
    isLoading: isDayLoading,
    refetch
  } = useMedSupportPublicToday(accessToken, sessionToken, logDate);
  const createEntry = useCreateMedSupportPublicEntry(accessToken);
  const updateEntry = useUpdateMedSupportPublicEntry(accessToken);
  const deleteEntry = useDeleteMedSupportPublicEntry(accessToken);

  const displayName = useMemo(
    () => dayLog?.clientFirstName || clientFirstName || 'Client',
    [dayLog?.clientFirstName, clientFirstName]
  );

  const displayLogDate = useMemo(
    () => formatMedicationLogDate(dayLog),
    [dayLog]
  );
  const isViewingToday = dayLog?.isToday !== false;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!accessToken) {
      setGateError('Invalid link');
      return;
    }
    if (!name.trim()) {
      setGateError('Enter your name to sign.');
      return;
    }
    try {
      const result = await createSession.mutateAsync({
        accessToken,
        payload: { password, name: name.trim(), role }
      });
      setSessionToken(result.sessionToken);
      setClientFirstName(result.clientFirstName);
      setSignerName(result.signerName);
    } catch (err) {
      const message = isAxiosError(err)
        ? String(
            (err.response?.data as { message?: string })?.message ??
              'Could not unlock'
          )
        : 'Could not unlock';
      setGateError(message);
    }
  };

  if (!sessionToken) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-start justify-center px-4 py-10">
        <form
          onSubmit={(e) => void handleUnlock(e)}
          className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
        >
          <h1 className="text-xl font-semibold">Medication Support</h1>
          <p className="text-sm text-muted-foreground">
            Enter the shared password, your name, and role. Your name is used as
            the digital signature, the same way clock-out works.
          </p>
          <InputField
            id="med-password"
            name="password"
            type="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            isRequired
          />
          <InputField
            id="med-name"
            name="name"
            type="text"
            label="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            isRequired
          />
          <div>
            <label
              className="text-sm font-medium mb-1 block"
              htmlFor="med-role"
            >
              Role
            </label>
            <select
              id="med-role"
              className="w-full rounded-md border border-border bg-input-background px-3 py-2 text-sm"
              value={role}
              onChange={(e) => setRole(e.target.value as MedicationSignerRole)}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {name.trim() ? (
            <div className="rounded-xl border border-border bg-muted/40 px-4 py-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Digital signature
              </p>
              <p
                className="text-3xl font-medium text-foreground"
                style={{
                  fontFamily: '"Segoe Script", "Brush Script MT", cursive'
                }}
              >
                {name.trim()}
              </p>
            </div>
          ) : null}
          {gateError ? (
            <p className="text-sm text-destructive">{gateError}</p>
          ) : null}
          <Button
            type="submit"
            variant="filled"
            title={createSession.isPending ? 'Unlocking…' : 'Unlock'}
            isLoading={createSession.isPending}
            isDisabled={createSession.isPending}
            className="w-full"
          />
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6 print:max-w-none">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Medication Log</h1>
            <p className="text-sm text-muted-foreground">
              Client: {displayName} · {isViewingToday ? 'Today' : 'Log date'}
              {displayLogDate ? ` (${displayLogDate})` : ''}
            </p>
            <p className="text-xs text-muted-foreground mt-1 print:hidden">
              Signed in as {signerName}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            title={isViewingToday ? 'Print today' : 'Print this day'}
            className="print:hidden"
            onClick={() => window.print()}
          />
        </header>

        <div className="rounded-xl border border-border bg-card p-4">
          <MedicationLogForm
            dayLog={dayLog}
            isLoading={isDayLoading}
            defaultByName={signerName}
            selectedLogDate={logDate}
            onLogDateChange={setLogDate}
            isSaving={
              createEntry.isPending ||
              updateEntry.isPending ||
              deleteEntry.isPending
            }
            onSubmitEntry={async (payload) => {
              await createEntry.mutateAsync({
                sessionToken,
                payload: {
                  ...payload,
                  signature:
                    payload.signature ||
                    renderNameSignatureDataUrl(payload.byName)
                }
              });
              await refetch();
            }}
            onUpdateEntry={async (entryId, payload) => {
              await updateEntry.mutateAsync({
                sessionToken,
                entryId,
                payload: {
                  ...payload,
                  signature:
                    payload.signature ||
                    renderNameSignatureDataUrl(payload.byName)
                }
              });
              await refetch();
            }}
            onDeleteEntry={async (entryId) => {
              await deleteEntry.mutateAsync({ sessionToken, entryId });
              await refetch();
            }}
          />
        </div>
      </div>
    </div>
  );
}
