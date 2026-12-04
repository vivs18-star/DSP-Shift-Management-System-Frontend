import { useTranslation } from 'react-i18next';

type EmailAlertPlaceholderKeyProps = {
  fieldKeys: readonly string[];
  translationPrefix: 'placeholderKey.configurable' | 'placeholderKey.hardCoded';
};

const EmailAlertPlaceholderKey = ({
  fieldKeys,
  translationPrefix
}: EmailAlertPlaceholderKeyProps) => {
  const { t } = useTranslation('emailAlerts');

  return (
    <aside className="rounded-14px border border-border bg-muted/25 p-4 lg:sticky lg:top-0 lg:self-start">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {t('placeholderKey.title')}
      </div>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {t('placeholderKey.hint')}
      </p>
      <ul className="mt-4 space-y-3">
        {fieldKeys.map((fieldKey) => (
          <li key={fieldKey} className="text-sm leading-5">
            <code className="rounded-md bg-background px-1.5 py-0.5 text-xs font-semibold text-primary">{`{{${fieldKey}}}`}</code>
            <p className="mt-1 text-muted-foreground">
              {t(`${translationPrefix}.${fieldKey}`)}
            </p>
          </li>
        ))}
      </ul>
    </aside>
  );
};

export default EmailAlertPlaceholderKey;
