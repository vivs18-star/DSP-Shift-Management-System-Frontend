import { useEffect, useRef, useState } from 'react';

import {
  isClientChecklistJobActive,
  useActiveClientChecklistJobs,
  useMarkClientChecklistJobReviewed
} from '@api/aiAssist';
import { clientChecklistJobPath } from '@helper/clientChecklistJobDeepLink';
import { showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import {
  checklistJobProgressPercent,
  checklistJobStatusKey
} from '../utils/clientChecklistJobStatus';

import type { ClientChecklistJobDTO } from '@api/types/clientChecklistSuggestion.dto';

const progressWidth = (job: ClientChecklistJobDTO): string | null => {
  const percent = checklistJobProgressPercent(job);
  return percent === null ? null : `${Math.max(5, percent)}%`;
};

/**
 * Bottom-right tray for checklist jobs that continue in the background.
 * Polls only while a job is running; finished jobs stay until reviewed.
 */
export function ClientChecklistJobsTray() {
  const { t } = useTranslation('clients');
  const navigate = useNavigate();
  const { canEdit } = usePermission('CLIENTS');
  const { data: jobs = [] } = useActiveClientChecklistJobs(canEdit);
  const { mutate: markReviewed } = useMarkClientChecklistJobReviewed();
  const [collapsed, setCollapsed] = useState(false);
  const previousStatusRef = useRef(new Map<string, string>());

  useEffect(() => {
    const previous = previousStatusRef.current;
    jobs.forEach((job) => {
      const before = previous.get(job.id);
      if (before && isClientChecklistJobActive({ status: before as never })) {
        if (job.status === 'completed') {
          showToast(
            t('checklistGenerator.tray.readyToast', { filename: job.filename }),
            'SUCCESS'
          );
        } else if (job.status === 'failed') {
          showToast(
            t('checklistGenerator.tray.failedToast', {
              filename: job.filename
            }),
            'ERROR'
          );
        }
      }
    });
    previousStatusRef.current = new Map(
      jobs.map((job) => [job.id, job.status])
    );
  }, [jobs, t]);

  if (!canEdit || jobs.length === 0) return null;

  const runningCount = jobs.filter(isClientChecklistJobActive).length;
  const open = (job: ClientChecklistJobDTO) =>
    navigate(clientChecklistJobPath(job.clientId, job.id));

  return (
    <section
      aria-label={t('checklistGenerator.tray.title')}
      className="fixed bottom-20 right-4 z-[110] w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card shadow-lg md:bottom-4 md:right-[88px]"
    >
      <header className="flex items-center justify-between gap-2 bg-muted px-4 py-2.5">
        <p className="text-sm font-semibold text-foreground">
          {runningCount > 0
            ? t('checklistGenerator.tray.running', { count: runningCount })
            : t('checklistGenerator.tray.ready', { count: jobs.length })}
        </p>
        <button
          type="button"
          className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-border"
          aria-label={
            collapsed
              ? t('checklistGenerator.tray.expand')
              : t('checklistGenerator.tray.collapse')
          }
          onClick={() => setCollapsed((value) => !value)}
        >
          <Icon
            name="arrowdown"
            className={clsx(
              'icon-wrapper h-4 w-4 transition-transform',
              collapsed && 'rotate-180'
            )}
          />
        </button>
      </header>

      {collapsed ? null : (
        <ul className="max-h-72 divide-y divide-border overflow-y-auto">
          {jobs.map((job) => {
            const running = isClientChecklistJobActive(job);
            const width = progressWidth(job);
            return (
              <li key={job.id} className="px-4 py-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-medium text-foreground"
                      title={job.filename}
                    >
                      {job.filename}
                    </p>
                    {job.clientName ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {job.clientName}
                      </p>
                    ) : null}
                    <p
                      className={clsx(
                        'mt-1 text-xs',
                        job.status === 'failed'
                          ? 'text-red'
                          : 'text-muted-foreground'
                      )}
                    >
                      {job.status === 'completed'
                        ? t('checklistGenerator.tray.suggestionsReady', {
                            count: job.suggestionCount ?? 0
                          })
                        : t(checklistJobStatusKey(job), {
                            processed: job.processedPages,
                            total: job.totalPages
                          })}
                    </p>
                  </div>
                  {running ? null : (
                    <button
                      type="button"
                      className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-muted"
                      aria-label={t('checklistGenerator.tray.dismiss')}
                      onClick={() => markReviewed(job.id)}
                    >
                      <Icon name="close" className="icon-wrapper h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {running ? (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className={clsx(
                        'h-full rounded-full bg-primary transition-all',
                        !width && 'w-1/3 animate-pulse'
                      )}
                      style={width ? { width } : undefined}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-2 cursor-pointer text-xs font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                    onClick={() => open(job)}
                  >
                    {job.status === 'completed'
                      ? t('checklistGenerator.tray.review')
                      : t('checklistGenerator.tray.open')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
