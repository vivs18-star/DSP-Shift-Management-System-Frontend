import { useMemo, useState } from 'react';

import {
  useDenyTimeCardAdjustment,
  useGetTimeCardAdjustmentResolve,
  useImplementTimeCardAdjustment
} from '@api/timeCardAdjustment';
import { TIME_CARD_FIELD_LABELS } from '@features/Caregiver/TimeCardAdjustment/constants';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { showToast } from '@/helper';

import type { TimeCardAdjustmentField } from '@api/types/timeCardAdjustment.dto';

const ResolveTimeCardAdjustment = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation('dsp');
  const { data, isLoading, isError, error } =
    useGetTimeCardAdjustmentResolve(token);
  const { mutate: denyRequest, isPending: isDenying } =
    useDenyTimeCardAdjustment();
  const { mutate: implementRequest, isPending: isImplementing } =
    useImplementTimeCardAdjustment();

  const [denyModalOpen, setDenyModalOpen] = useState(false);
  const [denialReason, setDenialReason] = useState('');
  const [resolved, setResolved] = useState(false);

  const fieldLabels = useMemo(
    () => ({
      GPS: 'GPS',
      NOTES: t('timeCard.notes'),
      CARE_CHECKLIST: t('timeCard.careChecklist'),
      START_TIME: t('timeCard.startTime'),
      END_TIME: t('timeCard.endTime')
    }),
    [t]
  );

  const errorMessage = useMemo(() => {
    const responseMessage = (
      error as { response?: { data?: { message?: string } } } | undefined
    )?.response?.data?.message;
    return responseMessage ?? t('timeCard.resolve.loadError');
  }, [error, t]);

  const renderRequestedValue = () => {
    if (!data) return null;
    const field = data.fieldToChange as TimeCardAdjustmentField;
    const value = data.requestedValue;

    switch (field) {
      case 'GPS':
        return (
          <p className="text-sm text-foreground">
            {t('timeCard.resolve.latitude')}: {String(value.latitude ?? '—')},{' '}
            {t('timeCard.resolve.longitude')}: {String(value.longitude ?? '—')}
            {value.gpsAccuracy != null
              ? `, ${t('timeCard.resolve.accuracy')}: ${String(value.gpsAccuracy)} ${t('timeCard.resolve.meters')}`
              : ''}
          </p>
        );
      case 'NOTES':
        return (
          <p className="text-sm text-foreground whitespace-pre-wrap">
            {String(value.notes ?? '—')}
          </p>
        );
      case 'START_TIME':
        return (
          <p className="text-sm text-foreground">
            {value.startedAt
              ? formatDateTime12Hour(String(value.startedAt))
              : '—'}
          </p>
        );
      case 'END_TIME':
        return (
          <p className="text-sm text-foreground">
            {value.endedAt ? formatDateTime12Hour(String(value.endedAt)) : '—'}
          </p>
        );
      case 'CARE_CHECKLIST': {
        const items = Array.isArray(value.items) ? value.items : [];
        return (
          <ul className="space-y-2">
            {items.map((item, index) => {
              const row = item as {
                itemId?: string;
                status?: string;
                comment?: string;
              };
              return (
                <li
                  key={row.itemId ?? index}
                  className="rounded-lg border border-border bg-muted px-3 py-2 text-sm"
                >
                  <span className="font-medium">{row.status ?? '—'}</span>
                  {row.comment ? (
                    <p className="text-muted-foreground mt-1">{row.comment}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        );
      }
      default:
        return (
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap">
            {JSON.stringify(value, null, 2)}
          </pre>
        );
    }
  };

  const handleDeny = () => {
    if (!token || !denialReason.trim()) {
      showToast(t('timeCard.resolve.provideDenialReason'), 'ERROR');
      return;
    }
    denyRequest(
      { token, denialReason: denialReason.trim() },
      {
        onSuccess: () => {
          setResolved(true);
          setDenyModalOpen(false);
          showToast(t('timeCard.resolve.denySuccess'), 'SUCCESS');
        },
        onError: (err: unknown) => {
          const message =
            (err as { response?: { data?: { message?: string } } })?.response
              ?.data?.message ?? t('timeCard.resolve.denyFailed');
          showToast(message, 'ERROR');
        }
      }
    );
  };

  const handleImplement = () => {
    if (!token) return;
    implementRequest(token, {
      onSuccess: () => {
        setResolved(true);
        showToast(t('timeCard.resolve.implementSuccess'), 'SUCCESS');
      },
      onError: (err: unknown) => {
        const message =
          (err as { response?: { data?: { message?: string } } })?.response
            ?.data?.message ?? t('timeCard.resolve.implementFailed');
        showToast(message, 'ERROR');
      }
    });
  };

  if (isLoading) {
    return (
      <div className="relative min-h-[320px]">
        <SectionLoader />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {t('timeCard.resolve.requestUnavailable')}
        </h2>
        <p className="text-sm text-muted-foreground">{errorMessage}</p>
      </div>
    );
  }

  if (resolved || data.status !== 'PENDING') {
    return (
      <div className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {t('timeCard.resolve.requestResolved')}
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t('timeCard.resolve.alreadyResolved')}
        </p>
        <Button
          variant="filled"
          title={t('timeCard.resolve.goBack')}
          onClick={() => navigate(-1)}
        />
      </div>
    );
  }

  const requesterName = data.requester
    ? `${data.requester.firstName} ${data.requester.lastName}`.trim()
    : t('timeCard.resolve.unknownUser');

  const fieldLabel =
    fieldLabels[data.fieldToChange as keyof typeof fieldLabels] ??
    TIME_CARD_FIELD_LABELS[data.fieldToChange] ??
    data.fieldToChange;

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-semibold text-foreground">
          {t('timeCard.resolve.title')}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t('timeCard.resolve.subtitle')}
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('timeCard.resolve.requestedBy')}
            </p>
            <p className="text-sm font-medium text-foreground">
              {requesterName}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('timeCard.resolve.client')}
            </p>
            <p className="text-sm font-medium text-foreground">
              {data.shift.clientName || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('timeCard.resolve.shiftStart')}
            </p>
            <p className="text-sm font-medium text-foreground">
              {data.shift.startedAt
                ? formatDateTime12Hour(data.shift.startedAt)
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('timeCard.resolve.shiftEnd')}
            </p>
            <p className="text-sm font-medium text-foreground">
              {data.shift.endedAt
                ? formatDateTime12Hour(data.shift.endedAt)
                : '—'}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            {t('timeCard.resolve.fieldToChange')}
          </p>
          <p className="text-sm font-medium text-foreground">{fieldLabel}</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            {t('timeCard.resolve.requestedValue')}
          </p>
          {renderRequestedValue()}
        </div>

        {data.timeChangeReason ? (
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
              {t('timeCard.resolve.timeChangeReason')}
            </p>
            <p className="text-sm text-foreground">{data.timeChangeReason}</p>
          </div>
        ) : null}

        {data.explanation ? (
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
              {t('timeCard.resolve.explanation')}
            </p>
            <p className="text-sm text-foreground whitespace-pre-wrap">
              {data.explanation}
            </p>
          </div>
        ) : null}

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            {t('timeCard.resolve.linkExpires')}
          </p>
          <p className="text-sm text-foreground">
            {formatDateTime12Hour(data.tokenExpiresAt)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 justify-end">
          <Button
            variant="outline"
            title={t('timeCard.resolve.deny')}
            onClick={() => setDenyModalOpen(true)}
            isDisabled={isDenying || isImplementing}
          />
          <Button
            variant="filled"
            title={t('timeCard.resolve.implementChanges')}
            onClick={handleImplement}
            isDisabled={isDenying || isImplementing}
          />
        </div>

        <Modal
          isOpen={denyModalOpen}
          onClose={() => setDenyModalOpen(false)}
          title={t('timeCard.resolve.denyModalTitle')}
          footer={
            <div className="flex justify-end gap-3 w-full">
              <Button
                variant="outline"
                title={t('timeCard.resolve.cancel')}
                onClick={() => setDenyModalOpen(false)}
              />
              <Button
                variant="filled"
                title={t('timeCard.resolve.confirmDeny')}
                onClick={handleDeny}
                isDisabled={isDenying}
              />
            </div>
          }
        >
        <TextArea
          label={t('timeCard.resolve.denialReasonLabel')}
          value={denialReason}
          onChange={(e) => setDenialReason(e.target.value)}
          placeholder={t('timeCard.resolve.denialReasonPlaceholder')}
          rows={4}
        />
      </Modal>
    </div>
  );
};

export default ResolveTimeCardAdjustment;
