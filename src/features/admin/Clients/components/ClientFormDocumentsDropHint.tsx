import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

const ClientFormDocumentsDropHint = () => {
  const { t } = useTranslation('clients');

  return (
    <div className="rounded-lg border border-dashed border-primary/35 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
      <div className="flex items-start gap-2.5">
        <Icon
          name="upload"
          className="icon-wrapper mt-0.5 size-4 shrink-0 text-primary"
        />
        <p>{t('form.documentsDropHint')}</p>
      </div>
    </div>
  );
};

export default ClientFormDocumentsDropHint;
