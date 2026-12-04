import { useEffect, useState } from 'react';

import {
  useDspInviteEmailTemplate,
  useUpdateDspInviteEmailTemplate
} from '@api/dspApplication';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

const DspApplicationInviteEmailPanel = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const { data, isLoading, isError } = useDspInviteEmailTemplate();
  const { mutate: saveTemplate, isPending } = useUpdateDspInviteEmailTemplate();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    if (data) {
      setSubject(data.subject);
      setBody(data.body);
    }
  }, [data]);

  const handleSave = () => {
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    if (!trimmedSubject || !trimmedBody) {
      toast.error(t('notifications.dspInviteEmail.errors.required'));
      return;
    }

    saveTemplate(
      { subject: trimmedSubject, body: trimmedBody },
      {
        onSuccess: () => {
          toast.success(t('notifications.dspInviteEmail.toast.saved'));
        },
        onError: () => {
          toast.error(t('notifications.dspInviteEmail.toast.saveFailed'));
        }
      }
    );
  };

  if (isLoading) {
    return (
      <div className="relative min-h-[200px]">
        <SectionLoader />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-red-600">
        {t('notifications.dspInviteEmail.loadFailed')}
      </p>
    );
  }

  return (
    <div className="rounded-14px border border-border bg-card p-4 md:p-6 space-y-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">
          {t('notifications.dspInviteEmail.title')}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('notifications.dspInviteEmail.description')}
        </p>
      </div>

      <InputField
        type="text"
        label={t('notifications.subject')}
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        isDisabled={!perm.canEdit}
      />

      <label className="text-muted-foreground text-sm font-medium block">
        {t('notifications.channelContent.EMAIL.bodyLabel')}
        <textarea
          className="mt-2 w-full min-h-40 rounded-10px border border-border bg-card px-4 py-3 text-foreground disabled:cursor-not-allowed disabled:opacity-60"
          value={body}
          disabled={!perm.canEdit}
          onChange={(event) => setBody(event.target.value)}
        />
      </label>

      <p className="text-xs text-muted-foreground">
        {t('notifications.dspInviteEmail.placeholderHint')}
      </p>

      {perm.canEdit ? (
        <div className="flex justify-end">
          <Button
            variant="filled"
            title={t('notifications.save')}
            onClick={handleSave}
            isLoading={isPending}
            isDisabled={isPending}
          />
        </div>
      ) : null}
    </div>
  );
};

export default DspApplicationInviteEmailPanel;
