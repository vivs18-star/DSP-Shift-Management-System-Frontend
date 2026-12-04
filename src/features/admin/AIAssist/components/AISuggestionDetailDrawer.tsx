import type { ReactNode } from 'react';

import { ShiftCarePlanDocumentReadOnly } from '@features/Caregiver/HomeVisits/VisitDetails/ShiftCarePlanDocumentReadOnly';
import { ShiftCarePlanSummary } from '@features/Caregiver/HomeVisits/VisitDetails/ShiftCarePlanSummary';
import { ShiftEvidenceReadOnly } from '@features/Caregiver/HomeVisits/VisitDetails/ShiftEvidenceReadOnly';
import { ShiftNotepadReadOnly } from '@features/Caregiver/HomeVisits/VisitDetails/ShiftNotepadReadOnly';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { SanitizedHtml } from '@lib/Common/SanitizedHtml';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  getConfidenceLabel,
  getSuggestionStatusLabel
} from '../utils/aiAssistDisplay';

import { IncidentSeverityBadge } from './IncidentSeverityBadge';

import type { QueueItem } from '../../AIAssist/types';
import type { AiSuggestionDetail } from '@api/repositories/aiAssist';

interface AISuggestionDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  item: QueueItem | null;
  detail?: AiSuggestionDetail;
  onAccept: () => void;
  onEdit: () => void;
  onReject: () => void;
  onOpenShift?: () => void;
  onAcknowledge?: () => void;
  onReview?: () => void;
  onDismiss?: () => void;
  onViewShiftDetails?: () => void;
}

const sectionCardClass = 'rounded-lg border border-border bg-card p-4';

type EvidenceSectionTone = 'emerald' | 'indigo' | 'teal' | 'amber';

const EVIDENCE_SECTION_STYLES: Record<
  EvidenceSectionTone,
  { wrap: string; icon: string }
> = {
  emerald: {
    wrap: 'rounded-lg border-2 border-emerald-300 bg-emerald-50/50 p-3 dark:border-emerald-800/50 dark:bg-emerald-950/25',
    icon: 'text-emerald-600 dark:text-emerald-400'
  },
  indigo: {
    wrap: 'rounded-lg border-2 border-indigo-300 bg-indigo-50/50 p-3 dark:border-indigo-800/50 dark:bg-indigo-950/25',
    icon: 'text-indigo-600 dark:text-indigo-400'
  },
  teal: {
    wrap: 'rounded-lg border-2 border-teal-300 bg-teal-50/50 p-3 dark:border-teal-800/50 dark:bg-teal-950/25',
    icon: 'text-teal-600 dark:text-teal-400'
  },
  amber: {
    wrap: 'rounded-lg border-2 border-amber-300 bg-amber-50/50 p-3 dark:border-amber-800/50 dark:bg-amber-950/25',
    icon: 'text-amber-600 dark:text-amber-400'
  }
};

function EvidenceSectionFrame({
  tone,
  children
}: {
  tone: EvidenceSectionTone;
  children: ReactNode;
}) {
  const styles = EVIDENCE_SECTION_STYLES[tone];
  return (
    <div
      className={clsx(
        styles.wrap,
        '[&>div]:border-0 [&>div]:bg-transparent [&>div]:shadow-none [&>div]:rounded-lg [&>div]:p-0'
      )}
    >
      {children}
    </div>
  );
}

export const AISuggestionDetailDrawer = ({
  isOpen,
  onClose,
  item,
  detail,
  onAccept,
  onEdit,
  onReject,
  onOpenShift,
  onAcknowledge,
  onReview,
  onDismiss,
  onViewShiftDetails
}: AISuggestionDetailDrawerProps) => {
  const { t } = useTranslation(['aiAssist', 'common']);
  const td = (key: string, options?: Record<string, unknown>) =>
    t(`drawerDetail.${key}`, options);

  if (!isOpen || !item) return null;

  const isIncident =
    item.suggestionType === 'INCIDENT_DETECTION' ||
    detail?.suggestionType === 'INCIDENT_DETECTION';

  const resolvedVisitId = item.visitId ?? item.shiftId;
  const incidentSeverity =
    detail?.incidentSeverity ?? item.incidentSeverity ?? 'MEDIUM';
  const incidentTypes = detail?.incidentTypes ?? item.incidentTypes ?? [];
  const visitNotes = detail?.visitNotes;
  const suggestedNextStep = detail?.suggestedNextStep;

  const targetItem = detail?.targetCarePlanItem;
  const audit = detail?.audit as
    | {
        suggestedBy?: string;
        generatedAt?: string;
        reviewedBy?: string | null;
        reviewedAt?: string | null;
        acceptedAsIs?: boolean;
        editedThenAccepted?: boolean;
        rejected?: boolean;
        finalizedByDsp?: string | null;
        evidenceLinkedCount?: number;
        suggestionId?: string;
      }
    | undefined;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 z-50 w-full overflow-y-auto border-l border-border bg-card shadow-2xl md:w-[600px] lg:w-[700px] xl:w-[800px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card p-4">
          <div className="flex flex-1 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-100 dark:bg-cyan-950/40">
              <Icon
                name="aiassist"
                className="text-cyan-600 dark:text-cyan-400"
              />
            </div>
            <div className="flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-medium text-foreground">
                  {isIncident ? td('incidentTitle') : td('suggestionTitle')}
                </h3>
                {isIncident ? (
                  <>
                    <IncidentSeverityBadge severity={incidentSeverity} />
                    {incidentTypes.map((type) => (
                      <span
                        key={type}
                        className="rounded bg-purple-100 px-2 py-0.5 text-xs text-purple-800 dark:bg-purple-950/40 dark:text-purple-300"
                      >
                        {type}
                      </span>
                    ))}
                    <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:border-blue-800/40 dark:bg-blue-950/30 dark:text-blue-300">
                      {td('confidenceSuffix', {
                        level: getConfidenceLabel(item.confidence)
                      })}
                    </span>
                  </>
                ) : (
                  <span
                    className={clsx(
                      'rounded-full px-2 py-0.5 text-xs font-medium',
                      item.suggestionStatus === 'Awaiting Review'
                        ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300'
                        : 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                    )}
                  >
                    {getSuggestionStatusLabel(item.suggestionStatus)}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {isIncident ? `${item.client} · ${item.dsp}` : item.itemType}
              </p>
              {isIncident && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {td('statusLabel', {
                    status: getSuggestionStatusLabel(item.suggestionStatus)
                  })}
                </p>
              )}
            </div>
          </div>
          <Button
            variant="none"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2! transition-colors hover:bg-muted"
            tooltip={t('drawer.closeDrawer')}
            icon={
              <Icon name="close" className="h-5 w-5 text-muted-foreground" />
            }
          />
        </div>

        <div className="space-y-6 p-6">
          <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-4 dark:border-blue-800/50 dark:bg-blue-950/30">
            <div className="flex items-start gap-3">
              <Icon
                name="shield"
                className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400"
              />
              <div>
                <h4 className="mb-1 text-sm font-medium text-blue-900 dark:text-blue-200">
                  {isIncident
                    ? td('incidentModuleTitle')
                    : td('adminModuleTitle')}
                </h4>
                <p className="text-xs text-blue-800 dark:text-blue-300/90">
                  {isIncident
                    ? td('incidentModuleText')
                    : td('adminModuleText')}
                </p>
              </div>
            </div>
          </div>

          {isIncident ? (
            <>
              <div className={sectionCardClass}>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon
                    name="alerttriangle"
                    className="h-4 w-4 text-orange-600"
                  />
                  {td('incidentSummary')}
                </h4>
                <SanitizedHtml
                  html={item.aiSuggestion}
                  className="text-sm text-foreground [&_*]:text-foreground"
                />
              </div>

              {suggestedNextStep ? (
                <div className={sectionCardClass}>
                  <h4 className="mb-2 text-sm font-medium text-foreground">
                    {td('suggestedNextStep')}
                  </h4>
                  <p className="text-sm text-foreground">{suggestedNextStep}</p>
                </div>
              ) : null}

              <div>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon name="doc" className="h-4 w-4" />
                  {td('triggeringNotes')}
                </h4>
                <p className="mb-3 text-xs text-muted-foreground">
                  {td('triggeringNotesHint')}
                </p>
                {visitNotes ? (
                  <EvidenceSectionFrame tone="amber">
                    <div className="rounded-lg bg-card/80 p-4">
                      <h5 className="mb-2 text-xs font-medium uppercase tracking-wide text-amber-800 dark:text-amber-300">
                        {td('shiftNotes')}
                      </h5>
                      <SanitizedHtml
                        html={visitNotes}
                        className="text-sm text-foreground [&_*]:text-foreground"
                      />
                    </div>
                  </EvidenceSectionFrame>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {td('noShiftNotes')}
                  </p>
                )}
                <div className="mt-4">
                  <EvidenceSectionFrame tone="amber">
                    <ShiftNotepadReadOnly visitId={resolvedVisitId} />
                  </EvidenceSectionFrame>
                </div>
              </div>

              <EvidenceSectionFrame tone="indigo">
                <ShiftCarePlanDocumentReadOnly
                  clientId={item.clientId}
                  shiftStartedAt={detail?.shiftDate}
                  viewerRole="admin"
                />
              </EvidenceSectionFrame>
            </>
          ) : (
            <>
              <div className={sectionCardClass}>
                <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon name="doc" className="h-4 w-4" />
                  {td('shiftContext')}
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('shiftId')}:
                    </span>
                    <div className="font-medium text-foreground">
                      {item.shiftId}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('client')}:
                    </span>
                    <div className="text-foreground">{item.client}</div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('dsp')}:
                    </span>
                    <div className="text-foreground">{item.dsp}</div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('shiftDate')}:
                    </span>
                    <div className="text-foreground">
                      {detail?.shiftDate ?? '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('carePlanVersion')}:
                    </span>
                    <div className="text-foreground">
                      {detail?.carePlanVersion ?? '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-purple-200 bg-purple-50 p-4 dark:border-purple-800/40 dark:bg-purple-950/25">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon
                    name="alerttriangle"
                    className="text-purple-600 dark:text-purple-400"
                  />
                  {td('targetCarePlanItem')}
                </h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('itemType')}:
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="rounded bg-purple-100 px-2 py-0.5 text-xs text-purple-800 dark:bg-purple-950/40 dark:text-purple-300">
                        {targetItem?.itemKind ?? td('goalFallback')}
                      </span>
                      {targetItem?.required && (
                        <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-800 dark:bg-orange-950/40 dark:text-orange-300">
                          {td('required')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('title')}:
                    </span>
                    <div className="text-sm font-medium text-foreground">
                      {targetItem?.title ?? item.itemType}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('description')}:
                    </span>
                    <div className="text-sm text-foreground">
                      {targetItem?.description ?? '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('timingContext')}:
                    </span>
                    <div className="text-sm text-foreground">
                      {targetItem?.timingContext ?? '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className={sectionCardClass}>
                <h4 className="mb-3 text-sm font-medium text-foreground">
                  {td('statusTracking')}
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('aiSuggestionStatus')}:
                    </span>
                    <div className="mt-1">
                      <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-800 dark:bg-orange-950/40 dark:text-orange-300">
                        {getSuggestionStatusLabel(item.suggestionStatus)}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('shiftDocumentationStatus')}:
                    </span>
                    <div className="mt-1">
                      <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300">
                        {detail?.shiftDocumentationStatus ?? td('unknown')}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 border-t border-border pt-3">
                  <p className="text-xs text-muted-foreground">
                    {td('statusTrackingNote')}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-800/40 dark:bg-cyan-950/25">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      name="aiassist"
                      className="h-5 w-5 text-cyan-600 dark:text-cyan-400"
                    />
                    <h4 className="text-sm font-medium text-cyan-900 dark:text-cyan-200">
                      {td('aiGeneratedSuggestion')}
                    </h4>
                  </div>
                  <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:border-blue-800/40 dark:bg-blue-950/30 dark:text-blue-300">
                    {td('advisoryOnly')}
                  </span>
                </div>
                <div className="mb-3 rounded-lg border border-cyan-300 bg-card p-4 dark:border-cyan-800/40">
                  <SanitizedHtml
                    html={item.aiSuggestion}
                    className="text-sm text-foreground [&_*]:text-foreground"
                  />
                </div>
                <div className="rounded border border-blue-200 bg-blue-50 p-3 dark:border-blue-800/40 dark:bg-blue-950/30">
                  <p className="text-xs text-blue-900 dark:text-blue-200">
                    {td('confidenceNote')}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon name="doc" className="h-4 w-4" />
                  {td('linkedEvidence')}
                </h4>
                <p className="mb-4 text-xs text-muted-foreground">
                  {td('linkedEvidenceHint')}
                </p>

                <div className="space-y-4">
                  <EvidenceSectionFrame tone="emerald">
                    <ShiftCarePlanSummary visitId={resolvedVisitId} />
                  </EvidenceSectionFrame>
                  <EvidenceSectionFrame tone="indigo">
                    <ShiftCarePlanDocumentReadOnly
                      clientId={item.clientId}
                      shiftStartedAt={detail?.shiftDate}
                      viewerRole="admin"
                    />
                  </EvidenceSectionFrame>
                  <EvidenceSectionFrame tone="teal">
                    <ShiftEvidenceReadOnly visitId={resolvedVisitId} />
                  </EvidenceSectionFrame>
                  <EvidenceSectionFrame tone="amber">
                    <ShiftNotepadReadOnly visitId={resolvedVisitId} />
                  </EvidenceSectionFrame>
                </div>
              </div>

              <div className="rounded-lg border-2 border-blue-300 bg-card p-4 dark:border-blue-800/50">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <Icon
                    name="shield"
                    className="h-4 w-4 text-blue-600 dark:text-blue-400"
                  />
                  {td('auditMetadata')}
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('suggestedBy')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.suggestedBy ?? td('aiSystem')}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('generatedAt')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.generatedAt ?? item.generatedAt}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('reviewedBy')}:
                    </span>
                    <div
                      className={
                        audit?.reviewedBy
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }
                    >
                      {audit?.reviewedBy ?? td('pendingReview')}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('reviewedAt')}:
                    </span>
                    <div
                      className={
                        audit?.reviewedAt
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }
                    >
                      {audit?.reviewedAt ?? td('notYetReviewed')}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('acceptedAsIs')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.acceptedAsIs ? td('yes') : '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('editedThenAccepted')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.editedThenAccepted ? td('yes') : '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('rejectedLabel')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.rejected ? td('yes') : '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">
                      {td('finalizedByDsp')}:
                    </span>
                    <div className="text-muted-foreground">
                      {audit?.finalizedByDsp ?? td('notYetFinalized')}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-xs text-muted-foreground">
                      {td('evidenceLinked')}:
                    </span>
                    <div className="text-foreground">
                      {audit?.evidenceLinkedCount != null
                        ? td('evidenceArtifacts', {
                            count: audit.evidenceLinkedCount
                          })
                        : '—'}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-xs text-muted-foreground">
                      {td('suggestionId')}:
                    </span>
                    <div className="font-mono text-xs text-foreground">
                      {audit?.suggestionId ?? item.id}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border-2 border-orange-300 bg-orange-50 p-4 dark:border-orange-800/50 dark:bg-orange-950/25">
                <div className="flex items-start gap-3">
                  <Icon
                    name="alerttriangle"
                    className="h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400"
                  />
                  <div>
                    <h4 className="mb-2 text-sm font-medium text-orange-900 dark:text-orange-200">
                      {td('guardrailsTitle')}
                    </h4>
                    <ul className="space-y-2 text-xs text-orange-800 dark:text-orange-300/90">
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          -
                        </span>
                        <span>{td('guardrail1')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          -
                        </span>
                        <span>{td('guardrail2')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          -
                        </span>
                        <span>{td('guardrail3')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          -
                        </span>
                        <span>{td('guardrail4')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="font-bold text-orange-600 dark:text-orange-400">
                          -
                        </span>
                        <span>{td('guardrail5')}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800/40 dark:bg-blue-950/30">
                <div className="flex items-start gap-3">
                  <Icon
                    name="doc"
                    className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400"
                  />
                  <div>
                    <h4 className="mb-1 text-sm font-medium text-blue-900 dark:text-blue-200">
                      {td('auditTrailTitle')}
                    </h4>
                    <p className="text-xs text-blue-800 dark:text-blue-300/90">
                      {td('auditTrailText')}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="sticky bottom-0 z-10 border-t-2 border-border bg-card p-6">
          {isIncident ? (
            <>
              <div className="mb-4 border-b border-border pb-4">
                <h5 className="mb-2 text-xs font-medium text-muted-foreground">
                  {td('navigation')}
                </h5>
                <Button
                  variant="none"
                  onClick={onViewShiftDetails}
                  className="inline-flex! w-auto max-w-full items-center justify-center gap-2! rounded-md border border-border px-4! py-2! text-xs! text-foreground hover:bg-muted"
                  icon={
                    <Icon
                      name="newpage"
                      className="h-3.5 w-3.5 text-foreground"
                    />
                  }
                  isIconFirst
                  title={t('drawer.viewShiftDetails')}
                />
              </div>

              <div className="mb-4 border-b border-border pb-4">
                <h5 className="mb-2 text-xs font-medium text-muted-foreground">
                  {td('incidentReviewActions')}
                </h5>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Button
                    variant="none"
                    onClick={onAcknowledge}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md bg-blue-600 px-3! py-2! text-xs! font-medium text-white hover:bg-blue-700"
                    icon={<Icon name="circlecheck" fill="currentColor" />}
                    isIconFirst
                    title={t('drawer.acknowledge')}
                  />
                  <Button
                    variant="none"
                    onClick={onReview}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md bg-green-600 px-3! py-2! text-xs! font-medium text-white hover:bg-green-700"
                    icon={<Icon name="validcheck" fill="currentColor" />}
                    isIconFirst
                    title={t('drawer.markReviewed')}
                  />
                  <Button
                    variant="none"
                    onClick={onDismiss}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md border-2 border-red-200 px-3! py-2! text-xs! font-medium text-red-600 hover:bg-red-50 dark:border-red-800/50 dark:text-red-400 dark:hover:bg-red-950/30"
                    icon={<Icon name="crossround" />}
                    isIconFirst
                    title={t('drawer.dismiss')}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 border-b border-border pb-4">
                <h5 className="mb-2 text-xs font-medium text-muted-foreground">
                  {td('navigation')}
                </h5>
                <Button
                  variant="none"
                  onClick={onOpenShift}
                  className="inline-flex! w-auto max-w-full items-center justify-center gap-2! rounded-md border border-border px-4! py-2! text-xs! text-foreground hover:bg-muted"
                  icon={
                    <Icon
                      name="newpage"
                      className="h-3.5 w-3.5 text-foreground"
                    />
                  }
                  isIconFirst
                  title={t('drawer.openRelatedShift')}
                />
              </div>

              <div className="mb-4 border-b border-border pb-4">
                <h5 className="mb-2 text-xs font-medium text-muted-foreground">
                  {td('reviewActionsAdmin')}
                </h5>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Button
                    variant="none"
                    onClick={onAccept}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md bg-green-600 px-3! py-2! text-xs! font-medium text-white hover:bg-green-700"
                    icon={<Icon name="circlecheck" fill="currentColor" />}
                    isIconFirst
                    title={t('drawer.accept')}
                  />
                  <Button
                    variant="none"
                    onClick={onEdit}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md bg-blue-600 px-3! py-2! text-xs! font-medium text-white hover:bg-blue-700"
                    icon={<Icon name="editdash" fill="currentColor" />}
                    isIconFirst
                    title={t('common:buttons.edit')}
                  />
                  <Button
                    variant="none"
                    onClick={onReject}
                    className="flex! w-full items-center justify-center gap-1.5! rounded-md border-2 border-red-200 px-3! py-2! text-xs! font-medium text-red-600 hover:bg-red-50 dark:border-red-800/50 dark:text-red-400 dark:hover:bg-red-950/30"
                    icon={<Icon name="crossround" />}
                    isIconFirst
                    title={t('drawer.reject')}
                  />
                </div>
              </div>
            </>
          )}

          <Button
            variant="none"
            onClick={onClose}
            className="w-full px-4! py-2! text-sm! text-muted-foreground hover:text-foreground"
            title={t('common:buttons.close')}
          />

          <div className="mt-4 border-t border-border pt-4">
            <p className="text-center text-xs text-muted-foreground">
              {td('footerNote')}
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

export default AISuggestionDetailDrawer;
