import { useMemo } from 'react';

import { Icon } from '@lib/Common/Icon';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

const GUARDRAIL_IDS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
const CAN_DO_IDS = ['1', '2', '3', '4'] as const;
const CANNOT_DO_IDS = ['1', '2', '3', '4'] as const;

const categoryStyles: Record<string, string> = {
  human_accountability: 'bg-orange-100 text-orange-800',
  data_integrity: 'bg-purple-100 text-purple-800',
  audit_compliance: 'bg-blue-100 text-blue-800',
  operational_safety: 'bg-green-100 text-green-800'
};

export const AIGuardrailsSettings = () => {
  const { t } = useTranslation('aiAssist');

  const guardrails = useMemo(
    () =>
      GUARDRAIL_IDS.map((id) => {
        const category = t(`guardrails.items.${id}.category`);
        return {
          id,
          rule: t(`guardrails.items.${id}.rule`),
          description: t(`guardrails.items.${id}.description`),
          category,
          categoryLabel: t(`guardrails.categories.${category}`)
        };
      }),
    [t]
  );

  const whatAICanDo = useMemo(
    () => CAN_DO_IDS.map((id) => t(`guardrails.canDo.${id}`)),
    [t]
  );

  const whatAICannotDo = useMemo(
    () => CANNOT_DO_IDS.map((id) => t(`guardrails.cannotDo.${id}`)),
    [t]
  );

  return (
    <div className="mx-auto flex w-full flex-col gap-6">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Icon name="shield" className="h-6 w-6 text-cyan-600" />
          <h2 className="text-2xl text-foreground">{t('guardrails.title')}</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('guardrails.subtitle')}
        </p>
      </div>

      <div className="rounded-lg border-2 border-orange-300 bg-orange-50 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100">
            <Icon name="lock" className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h3 className="mb-1 text-sm font-medium text-orange-900">
              {t('guardrails.coreTitle')}
            </h3>
            <p className="text-xs text-orange-800">
              {t('guardrails.coreText')}
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border bg-muted/50 px-4 py-3">
          <h3 className="text-sm text-foreground">
            {t('guardrails.enforcedTitle')}
          </h3>
        </div>

        <div className="divide-y divide-border">
          {guardrails.map((guardrail) => (
            <div key={guardrail.id} className="p-4 hover:bg-muted/20">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-2">
                    <h4 className="text-sm font-medium text-foreground">
                      {guardrail.rule}
                    </h4>
                    <span
                      className={clsx(
                        'rounded px-2 py-0.5 text-xs',
                        categoryStyles[guardrail.category] ??
                          'bg-muted text-muted-foreground'
                      )}
                    >
                      {guardrail.categoryLabel}
                    </span>
                    <span className="ml-auto flex items-center gap-1 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                      <Icon name="success" className="h-3 w-3" />
                      {t('guardrails.enforcedBadge')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {guardrail.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-green-200 bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
              <Icon name="success" className="h-4 w-4 text-green-600" />
            </div>
            <h4 className="text-sm font-medium text-foreground">
              {t('guardrails.canDoTitle')}
            </h4>
          </div>
          <ul className="space-y-2 text-xs text-muted-foreground">
            {whatAICanDo.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Icon
                  name="success"
                  className="mt-0.5 h-3 w-3 shrink-0 text-green-600"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-red-200 bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100">
              <Icon name="error" className="h-4 w-4 text-red-600" />
            </div>
            <h4 className="text-sm font-medium text-foreground">
              {t('guardrails.cannotDoTitle')}
            </h4>
          </div>
          <ul className="space-y-2 text-xs text-muted-foreground">
            {whatAICannotDo.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Icon
                  name="error"
                  className="mt-0.5 h-3 w-3 shrink-0 text-red-600"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-start gap-3">
          <Icon name="doc" className="h-5 w-5 shrink-0 text-blue-600" />
          <div>
            <h4 className="mb-1 text-sm font-medium text-blue-900">
              {t('guardrails.auditTitle')}
            </h4>
            <p className="text-xs text-blue-800">{t('guardrails.auditText')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIGuardrailsSettings;
