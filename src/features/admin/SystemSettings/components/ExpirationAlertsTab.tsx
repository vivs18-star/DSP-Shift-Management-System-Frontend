import { useEffect, useMemo, useState } from 'react';

import {
  useCreateSystemConfig,
  useGetSystemConfigByCategory,
  useUpdateSystemConfig
} from '@api/systemConfig';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import type { SystemConfigItem } from '@api/types/systemConfig.dto';

const CERT_LICENSE_CATEGORY = 'CERT_LICENSE_EXPIRATION_ALERT';
const CONTINUING_ED_CATEGORY = 'CONTINUING_ED_EXPIRATION_ALERT';

const ExpirationAlertsTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const [certLicenseAlert, setCertLicenseAlert] = useState('');
  const [continuingEdAlert, setContinuingEdAlert] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { data: certLicenseItemsRaw, isLoading: isCertLoading } =
    useGetSystemConfigByCategory(CERT_LICENSE_CATEGORY);
  const { data: continuingEdItemsRaw, isLoading: isContinuingEdLoading } =
    useGetSystemConfigByCategory(CONTINUING_ED_CATEGORY);

  const certLicenseItems = certLicenseItemsRaw as
    | SystemConfigItem[]
    | undefined;
  const continuingEdItems = continuingEdItemsRaw as
    | SystemConfigItem[]
    | undefined;

  const certLicenseItem = useMemo(
    () => certLicenseItems?.[0] ?? null,
    [certLicenseItems]
  );
  const continuingEdItem = useMemo(
    () => continuingEdItems?.[0] ?? null,
    [continuingEdItems]
  );

  const { mutateAsync: createConfig } = useCreateSystemConfig();
  const { mutateAsync: updateCertLicense } = useUpdateSystemConfig(
    CERT_LICENSE_CATEGORY
  );
  const { mutateAsync: updateContinuingEd } = useUpdateSystemConfig(
    CONTINUING_ED_CATEGORY
  );

  useEffect(() => {
    setCertLicenseAlert(certLicenseItem?.label ?? '');
  }, [certLicenseItem?.label]);

  useEffect(() => {
    setContinuingEdAlert(continuingEdItem?.label ?? '');
  }, [continuingEdItem?.label]);

  const saveCategoryValue = async (
    category: string,
    existingId: string | undefined,
    text: string
  ) => {
    if (existingId) {
      await (category === CERT_LICENSE_CATEGORY
        ? updateCertLicense({ id: existingId, data: { label: text } })
        : updateContinuingEd({ id: existingId, data: { label: text } }));
      return;
    }
    await createConfig({ category, label: text });
  };

  const handleSave = async () => {
    const certText = certLicenseAlert.trim();
    const continuingText = continuingEdAlert.trim();
    if (!certText || !continuingText) {
      toast.error(t('expirationAlerts.errors.bothRequired'));
      return;
    }

    setIsSaving(true);
    try {
      await Promise.all([
        saveCategoryValue(CERT_LICENSE_CATEGORY, certLicenseItem?.id, certText),
        saveCategoryValue(
          CONTINUING_ED_CATEGORY,
          continuingEdItem?.id,
          continuingText
        )
      ]);
      toast.success(t('expirationAlerts.toast.saved'));
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const isLoading = isCertLoading || isContinuingEdLoading;

  return (
    <div className="flex flex-col gap-4">
      {isLoading ? (
        <p className="text-sm text-muted-foreground">
          {t('expirationAlerts.loading')}
        </p>
      ) : (
        <div className="grid gap-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-muted-foreground">
              {t('expirationAlerts.certLicenseLabel')}
            </span>
            <textarea
              value={certLicenseAlert}
              onChange={(event) => setCertLicenseAlert(event.target.value)}
              className="w-full min-h-28 rounded-10px border border-border bg-card px-3 py-2.5 text-sm text-foreground"
              placeholder={t('expirationAlerts.templatePlaceholder')}
              disabled={!perm.canEdit}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-muted-foreground">
              {t('expirationAlerts.continuingEdLabel')}
            </span>
            <textarea
              value={continuingEdAlert}
              onChange={(event) => setContinuingEdAlert(event.target.value)}
              className="w-full min-h-28 rounded-10px border border-border bg-card px-3 py-2.5 text-sm text-foreground"
              placeholder={t('expirationAlerts.templatePlaceholder')}
              disabled={!perm.canEdit}
            />
          </label>
        </div>
      )}

      {perm.canEdit ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="filled"
            title={t('common:buttons.save')}
            className="rounded-10px"
            isLoading={isSaving}
            onClick={() => void handleSave()}
          />
        </div>
      ) : null}
    </div>
  );
};

export default ExpirationAlertsTab;
