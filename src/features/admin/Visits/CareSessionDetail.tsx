import { useMemo, useState } from 'react';

import {
  useGetCareSession,
  useGetSessionConfirmations
} from '@api/careSession';
import {
  CompletedShiftDocumentation,
  shouldShowFamilyNotesForAdmin
} from '@features/Caregiver/HomeVisits/VisitDetails/CompletedShiftDocumentation';
import { FamilyFreeformNotesAdminSection } from '@features/Caregiver/HomeVisits/VisitDetails/FamilyFreeformNotesAdminSection';
import clsx from 'clsx';

import type {
  CareSessionDTO,
  CareStaffingIntervalDTO,
  TwoToOneConfirmationDTO
} from '@api/types/careSession.dto';

type SessionVisit = CareSessionDTO['visits'][number];

type Props = {
  sessionId: string;
  /** When set, only show the concurrent DSP pair / window for this visit. */
  focusVisitId?: string | null;
};

type TabId = 'combined' | string;

function toMs(value?: string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function rangesOverlap(
  aStart?: string | null,
  aEnd?: string | null,
  bStart?: string | null,
  bEnd?: string | null
): boolean {
  const aStartMs = toMs(aStart);
  const bStartMs = toMs(bStart);
  if (aStartMs == null || bStartMs == null) return false;
  const aEndMs = toMs(aEnd) ?? Date.now();
  const bEndMs = toMs(bEnd) ?? Date.now();
  return aStartMs < bEndMs && bStartMs < aEndMs;
}

function dspLabel(visit: SessionVisit): string {
  if (!visit.dsp) return 'DSP';
  return (
    `${visit.dsp.firstName || ''} ${visit.dsp.lastName || ''}`.trim() || 'DSP'
  );
}

function confirmationResponseLabel(
  response: TwoToOneConfirmationDTO['response']
): string {
  switch (response) {
    case 'TIMED_OUT':
      return "Didn't respond";
    case 'CONFIRMED':
      return 'Confirmed';
    case 'DENIED':
      return 'Denied';
    case 'PENDING':
      return 'Pending';
    default:
      return response;
  }
}

/**
 * Prefer the RUNNING visit for a DSP; otherwise the most recently started visit.
 */
function pickVisitForDsp(visits: SessionVisit[]): SessionVisit {
  const running = visits.find((v) => v.status === 'RUNNING');
  if (running) return running;
  return [...visits].sort((a, b) => {
    const aMs = toMs(a.startedAt) ?? 0;
    const bMs = toMs(b.startedAt) ?? 0;
    return bMs - aMs;
  })[0];
}

export function CareSessionDetail({ sessionId, focusVisitId = null }: Props) {
  const { data: rawSession, isLoading } = useGetCareSession(sessionId);
  const { data: rawConfirmations } = useGetSessionConfirmations(sessionId);
  const [activeTab, setActiveTab] = useState<TabId>('combined');

  const session = rawSession as CareSessionDTO | undefined;
  const allConfirmations = (rawConfirmations ??
    []) as TwoToOneConfirmationDTO[];

  const scoped = useMemo(() => {
    if (!session) {
      return {
        visits: [] as SessionVisit[],
        dspVisits: [] as SessionVisit[],
        intervals: [] as CareStaffingIntervalDTO[],
        confirmations: [] as TwoToOneConfirmationDTO[],
        windowStart: null as string | null,
        windowEnd: null as string | null
      };
    }

    const allVisits = session.visits ?? [];
    const focusVisit = focusVisitId
      ? allVisits.find((v) => v.id === focusVisitId)
      : null;

    const relevantVisits = focusVisit
      ? allVisits.filter(
          (v) =>
            v.id === focusVisit.id ||
            rangesOverlap(
              focusVisit.startedAt,
              focusVisit.endedAt,
              v.startedAt,
              v.endedAt
            )
        )
      : allVisits;

    // One documentation entry per DSP (max 2 for a true 2:1 window).
    const byDsp = new Map<string, SessionVisit[]>();
    for (const visit of relevantVisits) {
      const key = visit.dspId || visit.id;
      const list = byDsp.get(key) ?? [];
      list.push(visit);
      byDsp.set(key, list);
    }
    const dspVisits = Array.from(byDsp.values()).map(pickVisitForDsp);

    const windowStart =
      focusVisit?.startedAt ??
      relevantVisits
        .map((v) => v.startedAt)
        .filter(Boolean)
        .sort()[0] ??
      session.startedAt;
    const windowEnd = focusVisit
      ? focusVisit.endedAt
      : relevantVisits.every((v) => v.endedAt)
        ? (relevantVisits
            .map((v) => v.endedAt)
            .filter((v): v is string => !!v)
            .sort()
            .at(-1) ?? null)
        : null;

    const relevantVisitIds = new Set(relevantVisits.map((v) => v.id));
    const intervals = (session.intervals ?? []).filter((interval) =>
      rangesOverlap(
        windowStart,
        windowEnd,
        interval.startedAt,
        interval.endedAt
      )
    );
    const confirmations = allConfirmations.filter((c) =>
      relevantVisitIds.has(c.visitId)
    );

    return {
      visits: relevantVisits,
      dspVisits,
      intervals,
      confirmations,
      windowStart,
      windowEnd
    };
  }, [session, focusVisitId, allConfirmations]);

  if (isLoading || !session) {
    return (
      <div className="p-4 text-muted-foreground text-sm">
        Loading session...
      </div>
    );
  }

  const clientName = session.client
    ? `${session.client.firstName || ''} ${session.client.lastName || ''}`.trim()
    : 'Client';

  const tabs: { id: TabId; label: string }[] = [
    { id: 'combined', label: 'Combined' },
    ...scoped.dspVisits.map((v) => ({
      id: v.id,
      label: `${dspLabel(v)}'s Notes`
    }))
  ];

  const activeVisit =
    activeTab === 'combined'
      ? null
      : (scoped.dspVisits.find((v) => v.id === activeTab) ?? null);

  return (
    <div className="flex flex-col gap-4">
      <div className="border-b border-border pb-2">
        <h3 className="text-lg font-semibold text-foreground">
          Care Session — {clientName}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {scoped.windowStart
            ? new Date(scoped.windowStart).toLocaleString()
            : ''}
          {scoped.windowEnd
            ? ` — ${new Date(scoped.windowEnd).toLocaleString()}`
            : ' — Ongoing'}
        </p>
        {scoped.dspVisits.length > 1 && (
          <p className="text-xs text-muted-foreground mt-1">
            DSPs on this 2:1 window:{' '}
            {scoped.dspVisits.map(dspLabel).join(' & ')}
          </p>
        )}
      </div>

      {scoped.intervals.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Staffing Intervals
          </p>
          <div className="flex flex-wrap gap-2">
            {scoped.intervals.map((interval: CareStaffingIntervalDTO) => (
              <span
                key={interval.id}
                className={clsx(
                  'text-xs px-2 py-1 rounded',
                  interval.ratio === 'TWO_TO_ONE'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-primary/10 text-primary'
                )}
              >
                {interval.ratio === 'THREE_TO_ONE'
                  ? '3:1'
                  : interval.ratio === 'TWO_TO_ONE'
                    ? '2:1'
                    : '1:1'}{' '}
                {new Date(interval.startedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
                {interval.endedAt
                  ? ` – ${new Date(interval.endedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}`
                  : ' – now'}
              </span>
            ))}
          </div>
        </div>
      )}

      {scoped.confirmations.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Confirmation Audit
          </p>
          <div className="space-y-1">
            {scoped.confirmations.map((c: TwoToOneConfirmationDTO) => (
              <div key={c.id} className="text-xs flex items-center gap-2">
                <span className="font-medium">
                  {c.dsp
                    ? `${c.dsp.firstName || ''} ${c.dsp.lastName || ''}`.trim()
                    : 'DSP'}
                </span>
                <span className="text-muted-foreground">({c.role})</span>
                <span
                  className={clsx(
                    'px-1.5 py-0.5 rounded',
                    c.response === 'CONFIRMED' && 'bg-success/15 text-success',
                    c.response === 'DENIED' &&
                      'bg-destructive/15 text-destructive',
                    c.response === 'TIMED_OUT' && 'bg-warning/15 text-warning',
                    c.response === 'PENDING' && 'bg-muted text-muted-foreground'
                  )}
                >
                  {confirmationResponseLabel(c.response)}
                </span>
                {c.escalatedToAdmin && (
                  <span className="text-destructive text-[10px]">
                    Escalated
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={clsx(
              'px-3 py-2 text-sm font-medium border-b-2 transition-colors',
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="pt-2">
        {activeTab === 'combined' ? (
          <div className="space-y-6">
            {scoped.dspVisits.map((v) => (
              <div key={v.id} className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center">
                    <span className="text-[10px] font-medium text-primary">
                      {(v.dsp?.firstName || 'D').charAt(0)}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-foreground">
                    {dspLabel(v)}
                  </span>
                </div>
                {shouldShowFamilyNotesForAdmin(v.status) ? (
                  <FamilyFreeformNotesAdminSection visitId={v.id} />
                ) : null}
                <CompletedShiftDocumentation
                  visitId={v.id}
                  clientId={session.clientId}
                  shiftStartedAt={v.startedAt}
                  shiftStatus={v.status}
                  viewerRole="admin"
                  hideFamilyNotes
                />
              </div>
            ))}
          </div>
        ) : activeVisit ? (
          <>
            {shouldShowFamilyNotesForAdmin(activeVisit.status) ? (
              <FamilyFreeformNotesAdminSection visitId={activeVisit.id} />
            ) : null}
            <CompletedShiftDocumentation
              visitId={activeVisit.id}
              clientId={session.clientId}
              shiftStartedAt={activeVisit.startedAt ?? null}
              shiftStatus={activeVisit.status}
              viewerRole="admin"
              hideFamilyNotes
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
