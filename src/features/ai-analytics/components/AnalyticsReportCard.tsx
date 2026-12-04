import MarkdownText from '@lib/Common/MarkdownText';

import { resolveAnalyticsDeepLinks } from '../lib/deepLinks';
import { stripMarkdownPlainText } from '../lib/formatLabels';
import {
  formatScopeLabel,
  formatTimeLabel,
  formatTimeWindowLabel,
  getReportDataState,
  hasZeroData,
  isFallbackReport,
  toUserFacingText,
  type ReportDataState
} from '../lib/reportState';
import { redactUuidsFromText } from '../lib/sanitizeDisplay';
import {
  AI_ANALYTICS_FALLBACK_NOTICE,
  AI_ANALYTICS_USER_ERROR_MESSAGE,
  type AnalyticsDeepLink,
  type AnalyticsReportBlock,
  type AnalyticsReportMessage
} from '../types';

import ReportBlocks from './ReportBlocks';

const DeepLinkButtons = ({ links }: { links?: AnalyticsDeepLink[] }) => {
  const resolved = resolveAnalyticsDeepLinks(links);
  if (!resolved.length) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {resolved.map((link) => (
        <a
          key={link.path}
          href={link.path}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground no-underline transition-colors hover:border-primary/50 hover:bg-muted/40"
        >
          {link.label ? `Open ${link.label} ↗` : `${link.path} ↗`}
        </a>
      ))}
    </div>
  );
};

/** Legacy path when the response did not include structured blocks. */
const buildLegacyBlocks = (
  report: AnalyticsReportMessage,
  suppressRisk = false
): AnalyticsReportBlock[] => {
  if (
    report.response_mode === 'factual' ||
    report.response_mode === 'conversational'
  ) {
    return [];
  }

  const blocks: AnalyticsReportBlock[] = [];
  if (report.impact_metrics?.length) {
    blocks.push({
      type: 'metric_grid',
      title: 'Key Operational Metrics',
      items: report.impact_metrics
    });
  }
  if (report.findings?.length) {
    blocks.push({
      type: 'insight_card',
      title: 'Key Operational Insights',
      items: report.findings
    });
  }
  if (report.drivers?.length) {
    blocks.push({
      type: 'table',
      title: 'Primary Drivers',
      columns: ['Driver', 'Impact'],
      rows: report.drivers.map((d) => [d.driver, d.impact])
    });
  }
  if (!suppressRisk && (report.risks?.length || report.risk_reason)) {
    const level = report.risk_level || 'Medium';
    blocks.push({
      type: 'alert_card',
      title: 'Operational Risk Detected',
      level,
      severity:
        level === 'Critical' || level === 'High'
          ? 'critical'
          : level === 'Medium'
            ? 'warning'
            : 'info',
      reason: report.risk_reason,
      items: report.risks?.length
        ? report.risks
        : report.risk_reason
          ? [report.risk_reason]
          : []
    });
  }
  if (report.recommendations?.length) {
    blocks.push({
      type: 'recommendation_card',
      title: 'Recommended Remediation',
      items: report.recommendations
    });
  }
  if (report.opportunities?.length) {
    blocks.push({
      type: 'opportunity_list',
      title: 'Opportunities',
      items: report.opportunities
    });
  }
  if (report.business_impact) {
    blocks.push({
      type: 'business_impact',
      title: 'Business Impact',
      content: report.business_impact
    });
  }
  const supporting = report.supporting_metrics;
  if (supporting && Object.keys(supporting).length > 0) {
    blocks.push({
      type: 'table',
      title: 'Supporting Metrics',
      columns: ['Metric', 'Value'],
      rows: Object.entries(supporting).map(([k, v]) => [k, v])
    });
  }
  return blocks;
};

interface AnalyticsReportCardProps {
  report: AnalyticsReportMessage;
  onAskQuestion?: (question: string) => void;
  askDisabled?: boolean;
  onRetry?: (report: AnalyticsReportMessage) => void;
  showFollowUps?: boolean;
}

const ExecutiveSummarySection = ({ content }: { content: string }) => (
  <div className="rounded-xl border border-aa-summary-header-border/70 bg-gradient-to-r from-aa-summary-header-bg to-aa-card px-4 py-3.5 sm:px-5">
    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-aa-summary-header-text">
      Executive summary
    </p>
    <MarkdownText
      content={content}
      className="mt-2 text-sm leading-6 text-foreground [&_li]:text-foreground [&_strong]:font-bold [&_strong]:text-foreground [&_ul]:mt-2"
    />
  </div>
);

const FollowUpSection = ({
  questions,
  onAskQuestion,
  disabled = false
}: {
  questions: string[];
  onAskQuestion?: (question: string) => void;
  disabled?: boolean;
}) => (
  <div className="rounded-xl border border-aa-card-border bg-muted/20 px-4 py-3">
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-aa-section-label">
      Follow-up questions
    </p>
    <ul className="flex flex-col gap-1.5">
      {questions.map((question) => {
        const plainQuestion = stripMarkdownPlainText(question);
        return (
          <li key={question}>
            <button
              type="button"
              disabled={disabled || !onAskQuestion || !plainQuestion}
              onClick={() => onAskQuestion?.(plainQuestion)}
              className="group flex w-full gap-2 rounded-lg px-1 py-1.5 text-left text-sm text-foreground transition-colors hover:bg-aa-card disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={`Ask follow-up: ${plainQuestion}`}
            >
              <span className="shrink-0 text-muted-foreground group-hover:text-primary">
                •
              </span>
              <span className="min-w-0 flex-1 group-hover:text-primary group-hover:underline">
                <MarkdownText
                  content={question}
                  className="text-sm text-inherit"
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  </div>
);

const PredictiveNoticeBanner = ({ notice }: { notice: string }) => (
  <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-warning-foreground">
      Predictive notice
    </p>
    <MarkdownText
      content={notice}
      className="mt-1.5 text-sm leading-5 text-foreground"
    />
  </div>
);

/** Shown when the backend flags the report as fallback / no live data. */
const FallbackNoticeBanner = () => (
  <div
    role="note"
    aria-label="Limited data notice"
    data-testid="ai-analytics-fallback-notice"
    className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3"
  >
    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-warning-foreground">
      Limited data
    </p>
    <p className="mt-1.5 text-sm leading-5 text-foreground">
      {AI_ANALYTICS_FALLBACK_NOTICE}
    </p>
  </div>
);

const UserQuestionBubble = ({ report }: { report: AnalyticsReportMessage }) => {
  const scope = formatScopeLabel(report.appointment_scope);
  const windowLabel = formatTimeWindowLabel(report.time_window);
  return (
    <div className="flex justify-end">
      <div className="max-w-full rounded-xl border border-aa-inquiry-border bg-aa-inquiry-bg px-4 py-3 shadow-[var(--aa-card-shadow)] sm:max-w-2xl">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-aa-inquiry-label">
          Active Leadership Inquiry
        </p>
        <p className="text-sm font-semibold leading-snug text-foreground sm:text-base">
          {report.question}
        </p>
        {scope || windowLabel ? (
          <p className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
            {scope ? (
              <span className="rounded-full border border-aa-card-border px-2 py-0.5 font-medium">
                {scope}
              </span>
            ) : null}
            {windowLabel ? (
              <span className="rounded-full border border-aa-card-border px-2 py-0.5 font-medium">
                {windowLabel}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
};

const STATE_BADGE: Record<ReportDataState, string | null> = {
  complete: null,
  partial: 'Partial data',
  unavailable: 'Quick summary',
  error: 'Unavailable'
};

const ReportMetaRow = ({ report }: { report: AnalyticsReportMessage }) => {
  const state = getReportDataState(report);
  const badge = STATE_BADGE[state];
  const time = formatTimeLabel(report.createdAt);
  const scope = formatScopeLabel(report.appointment_scope);
  const windowLabel = formatTimeWindowLabel(report.time_window);
  if (!time && !badge && !scope && !windowLabel) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
      {time ? <span>Data as of {time}</span> : null}
      {scope ? (
        <span className="rounded-full border border-aa-card-border px-2 py-0.5 font-medium">
          {scope}
        </span>
      ) : null}
      {windowLabel ? (
        <span className="rounded-full border border-aa-card-border px-2 py-0.5 font-medium">
          {windowLabel}
        </span>
      ) : null}
      {badge ? (
        <span className="rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 font-semibold text-warning-foreground">
          {badge}
        </span>
      ) : null}
      {state === 'partial' ? (
        <span>
          Some data couldn&apos;t be loaded; figures may be incomplete.
        </span>
      ) : null}
    </div>
  );
};

const RetryButton = ({
  report,
  onRetry
}: {
  report: AnalyticsReportMessage;
  onRetry?: (report: AnalyticsReportMessage) => void;
}) =>
  onRetry ? (
    <button
      type="button"
      onClick={() => onRetry(report)}
      className="inline-flex items-center rounded-lg border border-aa-card-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/50 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label={`Retry: ${report.question}`}
    >
      Retry
    </button>
  ) : null;

export const AnalyticsReportCard = ({
  report,
  onAskQuestion,
  askDisabled = false,
  onRetry,
  showFollowUps = true
}: AnalyticsReportCardProps) => {
  if (report.role === 'user') {
    if (!report.question) return null;
    return <UserQuestionBubble report={report} />;
  }

  const isGreeting = report.response_mode === 'conversational';
  const isFactual = report.response_mode === 'factual';
  const dataState = getReportDataState(report);
  const isFallback = isFallbackReport(report);
  // Degraded responses are where technical detail could leak; swap any such
  // text for the generic user-facing message.
  const sanitizeDegraded = (text: string, replacement: string) =>
    dataState === 'error' || dataState === 'unavailable'
      ? toUserFacingText(text, replacement)
      : text;
  const bodyText = sanitizeDegraded(
    redactUuidsFromText((report.summary || '').trim()),
    AI_ANALYTICS_USER_ERROR_MESSAGE
  );
  const zeroData = hasZeroData(report);
  const suppressRisk =
    dataState === 'error' || dataState === 'unavailable' || zeroData;
  const blocks = isGreeting
    ? []
    : report.blocks && report.blocks.length > 0
      ? report.blocks
      : isFactual
        ? []
        : buildLegacyBlocks(report, suppressRisk);

  if (isGreeting) {
    return (
      <article className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
        <div className="flex flex-col gap-3 p-5">
          {bodyText ? (
            <MarkdownText
              content={bodyText}
              className="text-sm leading-6 text-foreground"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No answer available.
            </p>
          )}
          <DeepLinkButtons links={report.deep_links} />
          {showFollowUps && report.follow_up_questions?.length ? (
            <FollowUpSection
              questions={report.follow_up_questions}
              onAskQuestion={onAskQuestion}
              disabled={askDisabled}
            />
          ) : null}
        </div>
      </article>
    );
  }

  const headline = report.headline
    ? sanitizeDegraded(
        redactUuidsFromText(report.headline),
        'Report unavailable'
      )
    : '';
  const showBodyText = Boolean(bodyText) && bodyText !== headline.trim();
  const summaryContent = showBodyText ? bodyText : headline || bodyText;

  return (
    <article
      id={`report-${report.id}`}
      tabIndex={-1}
      className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)] focus:outline-none"
    >
      <div className="flex flex-col gap-4 p-5">
        {report.predictive_notice ? (
          <PredictiveNoticeBanner notice={report.predictive_notice} />
        ) : null}

        {isFallback && !report.isError ? <FallbackNoticeBanner /> : null}

        <ReportMetaRow report={report} />

        {report.isError && headline ? (
          <h3 className="text-lg font-semibold text-foreground">
            {headline}
          </h3>
        ) : null}

        {summaryContent ? (
          <ExecutiveSummarySection content={summaryContent} />
        ) : null}

        {zeroData && dataState === 'complete' ? (
          <p className="rounded-lg border border-dashed border-aa-card-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            No activity in this window.
          </p>
        ) : null}

        {dataState === 'error' || dataState === 'unavailable' ? (
          <div>
            <RetryButton report={report} onRetry={onRetry} />
          </div>
        ) : null}

        {!summaryContent && !blocks.length ? (
          <MarkdownText
            content={
              bodyText ||
              headline ||
              'No analysis details were returned for this question.'
            }
            className="text-sm text-foreground"
          />
        ) : null}

        <ReportBlocks
          blocks={blocks}
          riskLevel={report.risk_level}
          riskReason={report.risk_reason}
          suppressAlerts={suppressRisk}
        />

        <DeepLinkButtons links={report.deep_links} />

        {showFollowUps && report.follow_up_questions?.length ? (
          <FollowUpSection
            questions={report.follow_up_questions}
            onAskQuestion={onAskQuestion}
            disabled={askDisabled}
          />
        ) : null}
      </div>
    </article>
  );
};

export default AnalyticsReportCard;
