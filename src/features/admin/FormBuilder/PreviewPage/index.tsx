import { useMemo, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  useFormTemplateDetail,
  useFormTemplateVersionSnapshot
} from '../api/hooks';
import {
  getVersionStatusClass,
  getVersionStatusLabelKey,
  isRenderableField
} from '../utils/versionUtils';

import FormRenderer from './components/FormRenderer';

import type { FormTemplateSchema } from '../api/types';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

interface PreviewPageProps {
  templateId: string;
  /** When set, preview this numbered published snapshot instead of draft/live head */
  version?: number;
  onBack: () => void;
}

const DEVICE_WIDTH: Record<DeviceMode, string> = {
  desktop: 'max-w-4xl',
  tablet: 'max-w-2xl',
  mobile: 'max-w-sm'
};

const PreviewPage = ({ templateId, version, onBack }: PreviewPageProps) => {
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const { t } = useTranslation('formBuilder');

  const { data: detail, isLoading: detailLoading } = useFormTemplateDetail(
    templateId,
    { enabled: version == null }
  );
  const { data: versionRow, isLoading: versionLoading } =
    useFormTemplateVersionSnapshot(templateId, version, {
      enabled: version != null && version > 0
    });

  const template = detail?.template;

  const schema: FormTemplateSchema = useMemo(() => {
    if (version != null && version > 0) {
      return versionRow?.schema ?? { fields: [] };
    }
    if (template?.draftSchema) {
      return template.draftSchema;
    }
    if (detail?.draftVersion?.schema) {
      return detail.draftVersion.schema;
    }
    if (detail?.latestPublishedVersion?.schema) {
      return detail.latestPublishedVersion.schema;
    }
    return { fields: [] };
  }, [
    version,
    versionRow?.schema,
    template?.draftSchema,
    detail?.draftVersion?.schema,
    detail?.latestPublishedVersion?.schema
  ]);

  const isLoading =
    version != null && version > 0 ? versionLoading : detailLoading;

  const isVersionPreview = version != null && version > 0;

  const subtitle = isVersionPreview
    ? `Preview · Version ${version}`
    : 'Preview Template';

  const versionStatusLabelKey = versionRow
    ? getVersionStatusLabelKey(versionRow.status)
    : null;

  const unsupportedFields = isVersionPreview
    ? (versionRow?.unsupportedFields ?? [])
    : (schema.fields ?? [])
        .filter((field) => !isRenderableField(field))
        .map((field) => ({
          id: field.id,
          type: String(field.type ?? ''),
          label: field.label ?? ''
        }));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-sm text-muted-foreground">Loading preview...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] -m-5">
      <div className="bg-card border-b border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="none"
              onClick={onBack}
              className="flex items-center gap-2! text-sm! text-muted-foreground/60 hover:text-muted-foreground"
            >
              <Icon name="backarrow" className="icon-wrapper w-4 h-4" />
              Back
            </Button>
            <div className="h-4 w-px bg-Gray" />
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">
                {subtitle}
              </span>
              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 dark:text-blue-300 rounded-full text-xs">
                Preview Mode
              </span>
              {isVersionPreview && versionRow && (
                <span
                  data-testid="preview-version-status"
                  className={clsx(
                    'px-2 py-0.5 border rounded-full text-xs',
                    getVersionStatusClass(versionRow.status)
                  )}
                >
                  {versionStatusLabelKey
                    ? t(versionStatusLabelKey)
                    : versionRow.status}
                  {versionRow.isCurrent ? ` · ${t('versions.current')}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center bg-muted rounded-lg p-1">
            {(['desktop', 'tablet', 'mobile'] as DeviceMode[]).map((mode) => (
              <Button
                key={mode}
                variant="none"
                onClick={() => setDeviceMode(mode)}
                className={clsx(
                  'p-2! rounded! transition-colors',
                  deviceMode === mode ? 'bg-card shadow-sm' : ''
                )}
                tooltip={mode.charAt(0).toUpperCase() + mode.slice(1)}
              >
                <Icon
                  name={
                    mode === 'desktop'
                      ? 'listview'
                      : mode === 'tablet'
                        ? 'gridview'
                        : 'mobiletoggle'
                  }
                  className="icon-wrapper w-4 h-4 text-muted-foreground"
                />
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-muted/30">
        <div className={clsx('mx-auto', DEVICE_WIDTH[deviceMode])}>
          {isVersionPreview && versionRow?.notes ? (
            <div className="bg-card border border-border rounded-10px p-4 mb-4">
              <h4 className="text-sm font-medium text-muted-foreground mb-1">
                {t('publishModal.versionNotes')}
              </h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {versionRow.notes}
              </p>
            </div>
          ) : null}
          {unsupportedFields.length > 0 ? (
            <div
              role="alert"
              className="bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700 rounded-10px p-4 mb-4 text-sm text-amber-800 dark:text-amber-300"
            >
              {t('versions.unsupportedFieldsWarning', {
                count: unsupportedFields.length
              })}
            </div>
          ) : null}
          <div className="bg-card border border-border rounded-20px p-6">
            {(schema.fields ?? []).length > 0 ? (
              <FormRenderer schema={schema} />
            ) : (
              <div className="text-center py-12">
                <Icon
                  name="doc"
                  className="w-12 h-12 text-Graymedium mx-auto mb-3"
                />
                <p className="text-sm text-muted-foreground">
                  No fields to preview for this template version.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-card border-t border-border px-6 py-3 flex justify-end">
        <Button
          variant="outline"
          title="Back"
          onClick={onBack}
          className="rounded-lg!"
        />
      </div>
    </div>
  );
};

export default PreviewPage;
