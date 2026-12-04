import { useEffect, useState } from 'react';

import {
  useGenerateMedicationSupportAccess,
  useMedicationSupportAccess,
  useMedicationSupportEntries,
  useRevokeMedicationSupportAccess,
  useVoidMedicationLogEntry
} from '@api/medicationSupport';
import { isoToPickerDate, pickerValueToIso } from '@features/MedicationSupport/medicationLogDate';
import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import { getCurrentDateISO } from '@/helper/dateUtils';

type Props = {
  clientId: string | undefined;
  medicationSupportRequired: boolean;
};

export function MedicationSupportAccessPanel({
  clientId,
  medicationSupportRequired
}: Props) {
  const { t } = useTranslation('clients');
  const [oneTimePassword, setOneTimePassword] = useState<string | null>(null);
  const [logDate, setLogDate] = useState(() => getCurrentDateISO());

  const { data: access } = useMedicationSupportAccess(
    medicationSupportRequired ? clientId : undefined
  );
  const { data: dayLog } = useMedicationSupportEntries(
    medicationSupportRequired && clientId ? clientId : undefined,
    logDate
  );
  const generate = useGenerateMedicationSupportAccess();
  const revoke = useRevokeMedicationSupportAccess();
  const voidEntry = useVoidMedicationLogEntry(clientId ?? '');

  // The one-time password must not survive a disable/re-enable cycle.
  useEffect(() => {
    if (!medicationSupportRequired) setOneTimePassword(null);
  }, [medicationSupportRequired]);

  if (!medicationSupportRequired) {
    return null;
  }

  if (!clientId) {
    return (
      <p className="text-xs text-muted-foreground mt-2">
        {t('form.medicationSupportSaveFirst')}
      </p>
    );
  }

  const fullUrl =
    access?.urlPath && typeof window !== 'undefined'
      ? `${window.location.origin}${access.urlPath}`
      : (access?.urlPath ?? null);

  const handleGenerate = async () => {
    try {
      const result = await generate.mutateAsync(clientId);
      setOneTimePassword(result.password);
      showToast(t('form.medicationSupportGenerated'), 'SUCCESS');
    } catch {
      // network/toast
    }
  };

  const handleRevoke = async () => {
    try {
      await revoke.mutateAsync(clientId);
      setOneTimePassword(null);
      showToast(t('form.medicationSupportRevoked'), 'SUCCESS');
    } catch {
      // network/toast
    }
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(t('form.medicationSupportCopied'), 'SUCCESS');
    } catch {
      showToast(t('form.medicationSupportCopyFailed'), 'ERROR');
    }
  };

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-border bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">
        {t('form.medicationSupportAccess')}
      </p>
      {fullUrl ? (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {t('form.medicationSupportLink')}
          </p>
          <div className="flex gap-2 items-start">
            <code className="text-xs break-all flex-1 bg-muted p-2 rounded">
              {fullUrl}
            </code>
            <Button
              type="button"
              variant="outline"
              className="!px-3 !py-2"
              title={t('form.copy')}
              onClick={() => void handleCopy(fullUrl)}
            />
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t('form.medicationSupportNoLink')}
        </p>
      )}

      {oneTimePassword ? (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {t('form.medicationSupportPasswordOnce')}
          </p>
          <div className="flex gap-2 items-center">
            <code className="text-sm font-mono bg-muted p-2 rounded flex-1">
              {oneTimePassword}
            </code>
            <Button
              type="button"
              variant="outline"
              className="!px-3 !py-2"
              title={t('form.copy')}
              onClick={() => void handleCopy(oneTimePassword)}
            />
          </div>
        </div>
      ) : access?.hasPassword ? (
        <p className="text-xs text-muted-foreground">
          {t('form.medicationSupportPasswordSet')}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="filled"
          className="!px-3 !py-2"
          title={
            access?.hasPassword
              ? t('form.medicationSupportRegenerate')
              : t('form.medicationSupportGenerate')
          }
          onClick={() => void handleGenerate()}
          isDisabled={generate.isPending}
          isLoading={generate.isPending}
        />
        {access?.hasPassword || access?.tokenPresent ? (
          <Button
            type="button"
            variant="outline"
            className="!px-3 !py-2"
            title={t('form.medicationSupportRevoke')}
            onClick={() => void handleRevoke()}
            isDisabled={revoke.isPending}
            isLoading={revoke.isPending}
          />
        ) : null}
      </div>

      <div className="border-t border-border pt-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="max-w-[200px]">
            <CustomDatePicker
              id="med-log-date"
              name="medicationLogDate"
              label={t('form.medicationSupportLogDate')}
              dateFormat="MM/dd/yy"
              placeholderText="MM/DD/YY"
              selected={isoToPickerDate(logDate)}
              maxDate={new Date()}
              onChange={(value) => {
                const iso = pickerValueToIso(value);
                if (iso) setLogDate(iso);
              }}
            />
          </div>
        </div>
        {(dayLog?.entries?.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t('form.medicationSupportNoEntries')}
          </p>
        ) : (
          <ul className="space-y-2 max-h-48 overflow-y-auto">
            {dayLog?.entries.map((entry) => (
              <li
                key={entry.id}
                className="text-xs border border-border rounded p-2 bg-muted"
              >
                <div
                  className={
                    entry.voidedAt ? 'line-through opacity-60' : undefined
                  }
                >
                  <span className="font-medium">
                    {entry.isSignOff
                      ? 'Signed — no medication given'
                      : entry.medicationGiven}
                  </span>
                  {entry.isSignOff ? (
                    entry.timeGiven?.trim() ? (
                      <>
                        {' · '}
                        {entry.timeGiven}
                      </>
                    ) : null
                  ) : (
                    <>
                      {' · '}
                      {entry.dosageGiven}
                      {' · '}
                      {entry.timeGiven}
                    </>
                  )}
                  {' · '}
                  {entry.byName}
                  {entry.hasSignature ? ' · signed' : ''}
                </div>
                {!entry.voidedAt ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="!px-3 !py-1.5 mt-1"
                    title={t('form.medicationSupportVoid')}
                    isDisabled={voidEntry.isPending}
                    onClick={() =>
                      void voidEntry.mutateAsync({ entryId: entry.id })
                    }
                  />
                ) : (
                  <span className="text-muted-foreground">
                    {t('form.medicationSupportVoided')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
