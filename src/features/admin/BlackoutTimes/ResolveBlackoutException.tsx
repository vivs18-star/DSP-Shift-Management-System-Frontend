import { useState } from 'react';

import {
  useApproveBlackoutExceptionByToken,
  useBlackoutExceptionResolveDetails,
  useDenyBlackoutExceptionByToken
} from '@api/blackoutTime';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { combineName, showToast } from '@/helper';

const readErrorMessage = (error: unknown, fallback: string): string => {
  const message = (
    error as { response?: { data?: { message?: unknown } } } | undefined
  )?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : fallback;
};

const ResolveBlackoutException = () => {
  const { t } = useTranslation('blackoutTimes');
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { data, isLoading, isError, error } =
    useBlackoutExceptionResolveDetails(token);
  const approveMutation = useApproveBlackoutExceptionByToken();
  const denyMutation = useDenyBlackoutExceptionByToken();

  const [denyModalOpen, setDenyModalOpen] = useState(false);
  const [denialReason, setDenialReason] = useState('');
  const [resolved, setResolved] = useState(false);

  const isBusy = approveMutation.isPending || denyMutation.isPending;

  const handleApprove = () => {
    if (!token) return;
    approveMutation
      .mutateAsync(token)
      .then(() => {
        setResolved(true);
        showToast(t('toasts.resolveApproved'), 'SUCCESS');
      })
      .catch((err: unknown) => {
        showToast(readErrorMessage(err, t('toasts.approveFailed')), 'ERROR');
      });
  };

  const handleDeny = () => {
    if (!token) return;
    if (denialReason.trim().length < 3) {
      showToast(t('toasts.resolveDenialRequired'), 'ERROR');
      return;
    }
    denyMutation
      .mutateAsync({ token, denialReason: denialReason.trim() })
      .then(() => {
        setResolved(true);
        setDenyModalOpen(false);
        showToast(t('toasts.resolveDenied'), 'SUCCESS');
      })
      .catch((err: unknown) => {
        showToast(readErrorMessage(err, t('toasts.denyFailed')), 'ERROR');
      });
  };

  if (isLoading) {
    return (
      <div className="relative min-h-80">
        <SectionLoader />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {t('resolve.unavailableTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {readErrorMessage(error, t('resolve.unavailableDescription'))}
        </p>
      </div>
    );
  }

  if (resolved || data.status !== 'PENDING') {
    return (
      <div className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-foreground mb-2">
          {t('resolve.resolvedTitle')}
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t('resolve.resolvedDescription')}
        </p>
        <Button
          variant="filled"
          title={t('actions.goBack')}
          onClick={() => navigate(-1)}
          className="rounded-10px px-5"
        />
      </div>
    );
  }

  const dspName =
    combineName({ names: [data.dsp?.firstName, data.dsp?.lastName] }) || '—';
  const clientName =
    combineName({ names: [data.client?.firstName, data.client?.lastName] }) ||
    '—';

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-semibold text-foreground">
          {t('resolve.title')}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t('resolve.description')}
        </p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('labels.requestedBy')}
            </p>
            <p className="text-sm font-medium text-foreground">{dspName}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('labels.client')}
            </p>
            <p className="text-sm font-medium text-foreground">{clientName}</p>
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            {t('labels.blackout')}
          </p>
          <p className="text-sm font-medium text-foreground">
            {data.blackout?.reason ?? '—'}
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            {t('labels.explanation')}
          </p>
          <p className="text-sm text-foreground whitespace-pre-wrap">
            {data.explanation}
          </p>
        </div>

        {data.tokenExpiresAt ? (
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
              {t('labels.linkExpires')}
            </p>
            <p className="text-sm text-foreground">
              {formatDateTime12Hour(data.tokenExpiresAt)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3 justify-end">
        <Button
          variant="outline"
          title={t('actions.deny')}
          onClick={() => setDenyModalOpen(true)}
          isDisabled={isBusy}
          className="rounded-10px px-5"
        />
        <Button
          variant="filled"
          title={t('actions.approve')}
          onClick={handleApprove}
          isLoading={approveMutation.isPending}
          isDisabled={isBusy}
          className="rounded-10px px-5"
        />
      </div>

      <Modal
        isOpen={denyModalOpen}
        onClose={() => setDenyModalOpen(false)}
        title={t('denyModal.title')}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('actions.cancel')}
              onClick={() => setDenyModalOpen(false)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actions.deny')}
              onClick={handleDeny}
              isLoading={denyMutation.isPending}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <TextArea
          name="denialReason"
          label={t('labels.denialReason')}
          isRequired
          value={denialReason}
          onChange={(e) => setDenialReason(e.target.value)}
          placeholder={t('denyModal.resolvePlaceholder')}
          rows={4}
        />
      </Modal>
    </div>
  );
};

export default ResolveBlackoutException;
