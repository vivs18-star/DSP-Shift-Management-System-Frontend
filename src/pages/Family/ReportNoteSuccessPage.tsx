import { useEffect } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

export default function FamilyReportNoteSuccessPage() {
  const { t } = useTranslation('layout');
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      navigate(ROUTES.FAMILY_SHIFT_NOTES.path, { replace: true });
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="rounded-full bg-primary/10 p-4 text-3xl">✓</div>
      <h1 className="text-2xl font-bold text-foreground">
        {t('family.thankYou')}
      </h1>
      <p className="text-muted-foreground">{t('family.thankYouBody')}</p>
    </div>
  );
}
