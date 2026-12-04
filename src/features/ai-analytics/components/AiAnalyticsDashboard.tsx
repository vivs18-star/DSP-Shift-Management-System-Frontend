import { useCallback, useEffect, useRef, useState } from 'react';

import {
  clearAiAnalyticsSession,
  fetchAiAnalyticsSession,
  sendAiAnalyticsMessage
} from '@api/aiAnalytics';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';

import { composeBlocks, hydrateSessionMessage } from '../lib/composeBlocks';
import { resolveAnalyticsDeepLinks } from '../lib/deepLinks';
import {
  AI_ANALYTICS_SUGGESTED_PROMPTS,
  AI_ANALYTICS_USER_ERROR_MESSAGE,
  type AnalyticsChatResponse,
  type AnalyticsReportMessage
} from '../types';

import {
  AnalyticsFilterBar,
  type AnalyticsTimeWindow
} from './AnalyticsFilterBar';
import { AnalyticsProgress } from './AnalyticsProgress';
import { AnalyticsReportCard } from './AnalyticsReportCard';
import { QuestionChips } from './QuestionChips';

const CONVERSATION_STORAGE_KEY = 'ai_analytics_conversation_id';

const createConversationId = (): string => {
  const id = `conv-${Date.now()}`;
  sessionStorage.setItem(CONVERSATION_STORAGE_KEY, id);
  return id;
};

const getOrCreateConversationId = (): string =>
  sessionStorage.getItem(CONVERSATION_STORAGE_KEY) || createConversationId();

const resolveSummary = (response: AnalyticsChatResponse | undefined): string =>
  (response?.summary || response?.answer || response?.narrative || '').trim();

interface FilterSnapshot {
  appointment_scope: string;
  time_window: string;
}

const mapAssistantReport = (
  trimmed: string,
  response: AnalyticsChatResponse,
  filters: FilterSnapshot
): AnalyticsReportMessage => {
  const summary = resolveSummary(response);
  const narrative = summary || response.headline || 'No analysis returned.';

  return {
    id: `report-${Date.now()}`,
    role: 'assistant',
    question: trimmed,
    createdAt: Date.now(),
    headline: response.headline,
    summary: narrative,
    blocks:
      response.response_mode === 'conversational'
        ? []
        : composeBlocks(response),
    impact_metrics: response.impact_metrics,
    findings: response.findings,
    drivers: response.drivers,
    risks: response.risks,
    recommendations: response.recommendations,
    opportunities: response.opportunities,
    business_impact: response.business_impact,
    supporting_metrics: response.supporting_metrics,
    risk_level: response.risk_level,
    risk_reason: response.risk_reason,
    is_predictive_request: response.is_predictive_request,
    predictive_notice: response.predictive_notice,
    response_mode: response.response_mode,
    follow_up_questions: response.follow_up_questions,
    deep_links: resolveAnalyticsDeepLinks(response.deep_links),
    data_status: response.data_status,
    is_fallback: response.is_fallback,
    data_available: response.data_available,
    partial: response.partial,
    tools_failed: response.tools_failed,
    appointment_scope: filters.appointment_scope,
    time_window: filters.time_window
  };
};

export const AiAnalyticsDashboard = () => {
  const [input, setInput] = useState('');
  const [reports, setReports] = useState<AnalyticsReportMessage[]>([]);
  const [conversationId, setConversationId] = useState(
    getOrCreateConversationId
  );
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [timeWindow, setTimeWindow] =
    useState<AnalyticsTimeWindow>('this_week');
  const [appointmentScope, setAppointmentScope] = useState('all');
  const feedRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingQuestionRef = useRef('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSession = async () => {
      try {
        const session = await fetchAiAnalyticsSession(conversationId);
        if (!cancelled && session.messages.length) {
          setReports((prev) =>
            prev.length
              ? prev
              : session.messages.map((message) =>
                  hydrateSessionMessage(
                    message as unknown as Record<string, unknown>
                  )
                )
          );
          setSessionRestored(true);
        }
      } catch {
        // Empty feed if session missing
      } finally {
        if (!cancelled) setIsSessionLoading(false);
      }
    };
    void loadSession();
    return () => {
      cancelled = true;
    };
    // Only load once per conversation id; conversation switches reset state first.
  }, [conversationId]);

  useEffect(() => {
    if (!reports.length && !isPending) return;
    feedRef.current?.scrollTo({
      top: feedRef.current.scrollHeight,
      behavior: 'smooth'
    });
  }, [reports, isPending]);

  const runAnalysis = useCallback(
    async (text: string, options?: { skipUserBubble?: boolean }) => {
      const trimmed = text.trim();
      if (!trimmed || isPending) return;

      const filters: FilterSnapshot = {
        appointment_scope: appointmentScope,
        time_window: timeWindow
      };

      if (!options?.skipUserBubble) {
        setReports((prev) => [
          ...prev,
          {
            id: `q-${Date.now()}`,
            role: 'user',
            question: trimmed,
            createdAt: Date.now(),
            appointment_scope: filters.appointment_scope,
            time_window: filters.time_window
          }
        ]);
      }
      setInput('');
      setIsPending(true);
      pendingQuestionRef.current = trimmed;

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response: AnalyticsChatResponse = await sendAiAnalyticsMessage(
          {
            message: trimmed,
            conversation_id: conversationId,
            appointment_scope: filters.appointment_scope,
            time_window: filters.time_window
          },
          controller.signal
        );
        setReports((prev) => [
          ...prev,
          mapAssistantReport(trimmed, response, filters)
        ]);
        setAnnouncement('Report ready');
      } catch {
        if (controller.signal.aborted) {
          // Cancelled by the user — keep the question editable, add no card.
          setInput(trimmed);
          setAnnouncement('Report generation cancelled');
          return;
        }
        setReports((prev) => [
          ...prev,
          {
            id: `error-${Date.now()}`,
            role: 'assistant',
            question: trimmed,
            createdAt: Date.now(),
            headline: 'Report unavailable',
            summary: AI_ANALYTICS_USER_ERROR_MESSAGE,
            isError: true,
            response_mode: 'analytical',
            data_status: 'unavailable',
            appointment_scope: filters.appointment_scope,
            time_window: filters.time_window
          }
        ]);
        setAnnouncement('Report unavailable. Please try again in a moment.');
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setIsPending(false);
      }
    },
    [appointmentScope, conversationId, isPending, timeWindow]
  );

  const cancelAnalysis = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const startNewConversation = useCallback(async () => {
    abortRef.current?.abort();
    try {
      await clearAiAnalyticsSession();
    } catch {
      // Start fresh locally even if clearing fails server-side.
    }
    setReports([]);
    setSessionRestored(false);
    setAnnouncement('');
    setConversationId(createConversationId());
    setIsSessionLoading(false);
  }, []);

  const lastAssistantIndex = reports.reduce(
    (found, report, index) => (report.role === 'assistant' ? index : found),
    -1
  );

  const autoGrowTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  };

  return (
    <section className="ai-analytics-screen flex h-full min-h-0 w-full flex-col overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-aa-card-border px-3 py-2 sm:px-4 lg:px-5">
        <p className="text-xs text-muted-foreground sm:text-sm">
          Ask about shifts, staffing, documentation, AI Assist, and support.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <AnalyticsFilterBar
            timeWindow={timeWindow}
            onTimeWindowChange={setTimeWindow}
            disabled={isPending}
          />
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            Scope
            <select
              value={appointmentScope}
              disabled={isPending}
              onChange={(event) => setAppointmentScope(event.target.value)}
              className="rounded-full border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Appointment scope"
            >
              <option value="all">All appointments</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => void startNewConversation()}
            className="rounded-full border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Start a new conversation"
          >
            New conversation
          </button>
        </div>
      </header>

      <div
        ref={feedRef}
        className="min-h-0 flex-1 overflow-y-auto bg-aa-feed px-3 py-3 sm:px-4 lg:px-5"
        role="log"
        aria-label="Analytics reports"
      >
        <div className="flex w-full flex-col gap-4">
          {isSessionLoading && reports.length === 0 && !isPending ? (
            <SectionLoader className="relative min-h-[12vh]" />
          ) : null}

          {sessionRestored && reports.length > 0 ? (
            <p className="text-center text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Previous conversation restored
            </p>
          ) : null}

          {reports.length === 0 && !isPending && !isSessionLoading ? (
            <div className="rounded-xl border border-dashed border-aa-card-border bg-aa-card px-5 py-10 text-center shadow-[var(--aa-card-shadow)]">
              <p className="text-base font-semibold text-foreground">
                Ready to generate your first operations report
              </p>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                Select a suggested question or ask about shifts, staffing,
                documentation, or support. Responses include metrics, charts,
                tables, and recommendations when useful.
              </p>
            </div>
          ) : null}

          {reports.map((report, index) => (
            <AnalyticsReportCard
              key={report.id}
              report={report}
              onAskQuestion={(question) => void runAnalysis(question)}
              askDisabled={isPending}
              onRetry={(failed) =>
                void runAnalysis(failed.question, { skipUserBubble: true })
              }
              showFollowUps={index === lastAssistantIndex}
            />
          ))}

          {isPending ? <AnalyticsProgress onCancel={cancelAnalysis} /> : null}
        </div>
      </div>

      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      <div className="shrink-0 border-t border-aa-card-border bg-aa-card px-3 py-2 sm:px-4 lg:px-5">
        <div className="mb-2">
          <QuestionChips
            suggestions={AI_ANALYTICS_SUGGESTED_PROMPTS.slice(0, 6)}
            disabled={isPending}
            onSelect={(value) => void runAnalysis(value)}
            compact
          />
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void runAnalysis(input);
          }}
        >
          <label
            htmlFor="ai-analytics-composer"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-aa-section-label"
          >
            Ask a question
          </label>
          <div className="relative">
            <textarea
              id="ai-analytics-composer"
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                autoGrowTextarea();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void runAnalysis(input);
                }
              }}
              placeholder="Ask an operations question…"
              disabled={isPending}
              maxLength={2000}
              className="max-h-36 w-full resize-none rounded-lg border border-aa-card-border bg-background py-2 pl-3 pr-12 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
              aria-describedby="ai-analytics-composer-hint"
            />
            <button
              type="submit"
              disabled={isPending || !input.trim()}
              className="absolute right-1 top-1 inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Send question"
            >
              <Icon name="sendplane" className="h-4 w-4" />
            </button>
          </div>
          <p
            id="ai-analytics-composer-hint"
            className="mt-1 text-[11px] text-muted-foreground"
          >
            {isPending
              ? 'Generating report… your question will be editable again when it finishes or is cancelled.'
              : 'Enter to send · Shift+Enter for a new line'}
          </p>
        </form>
      </div>
    </section>
  );
};

export default AiAnalyticsDashboard;
