import { useEffect, useState } from 'react';

import { useFetchAllVisits } from '@api/newShift';
import { AllVisitsResponse } from '@api/types/visits.dto';
import { SHIFT_STATUS } from '@constant/index';
import {
  SHIFT_MANAGEMENT_COLUMNS,
  SHIFT_MANAGEMENT_STATUSES
} from '@features/admin/ShiftsManagement/shiftManagementShared';
import CompletedShiftsModal from '@features/admin/Users/CompletedShiftsModal';
import { formatDate, formatDateTime12Hour } from '@helper/dateUtils';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

const LIMIT = 10;

type ClientVisitLogsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName: string;
};

const ClientVisitLogsModal = ({
  isOpen,
  onClose,
  clientId,
  clientName
}: ClientVisitLogsModalProps) => {
  const { t } = useTranslation(['clients', 'common']);
  const [page, setPage] = useState(1);
  const [detailShift, setDetailShift] = useState<{
    visitId: string;
    dspId: string;
    dspName: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPage(1);
      setDetailShift(null);
    }
  }, [isOpen, clientId]);

  const { data: listPayload, isLoading } = useFetchAllVisits(
    Boolean(isOpen && clientId),
    {
      'clientId[]': [clientId],
      'status[]': [...SHIFT_MANAGEMENT_STATUSES],
      page,
      limit: LIMIT,
      sortColumn: 'createdAt',
      sortOrder: 'DESC',
      columns: [...SHIFT_MANAGEMENT_COLUMNS, 'isAdminOnly']
    }
  );

  const rows =
    (listPayload as { rows?: Partial<AllVisitsResponse>[] } | undefined)
      ?.rows ?? [];
  const total = (listPayload as { total?: number } | undefined)?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const handleClose = () => {
    setDetailShift(null);
    setPage(1);
    onClose();
  };

  return (
    <>
      <Modal
        id="client-visit-logs-modal"
        isOpen={isOpen && !detailShift}
        onClose={handleClose}
        title={t('visitLogs.title', {
          clientName,
          defaultValue: `Shift logs · ${clientName}`
        })}
        width="lg"
        contentClassName="max-h-[75vh] overflow-y-auto scrollbar-thin-v pr-1.5"
      >
        {isLoading ? (
          <div className="flex flex-col gap-3 py-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12">
            <Icon
              name="clock"
              className="icon-wrapper h-10 w-10 text-Gray-400"
            />
            <p className="text-sm text-Gray-400">
              {t('visitLogs.empty', {
                defaultValue: 'No shifts logged for this client yet.'
              })}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {rows.map((shift) => {
              const visitId = shift.id;
              const dspName = combineName({
                names: [shift.dsp?.firstName, shift.dsp?.lastName]
              });
              const status =
                shift.status ||
                (shift.draft ? SHIFT_STATUS.DRAFT : SHIFT_STATUS.COMPLETED);
              return (
                <button
                  key={visitId}
                  type="button"
                  disabled={!visitId || !shift.dsp?.id}
                  onClick={() => {
                    if (!visitId || !shift.dsp?.id) return;
                    setDetailShift({
                      visitId,
                      dspId: shift.dsp.id,
                      dspName:
                        dspName ||
                        t('visitLogs.unknownDsp', {
                          defaultValue: 'DSP'
                        })
                    });
                  }}
                  className="flex w-full cursor-pointer flex-col gap-2 rounded-xl border border-border p-4 text-left transition-all duration-200 hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {dspName ||
                          t('visitLogs.unknownDsp', { defaultValue: 'DSP' })}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {shift.startedAt
                          ? formatDate(String(shift.startedAt))
                          : '-'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                      {shift.isAdminOnly ? (
                        <span className="rounded-full border border-violet-300 bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800 dark:border-violet-700 dark:bg-violet-900/30 dark:text-violet-200">
                          {t('visitLogs.adminOnlyBadge', {
                            defaultValue: 'Unity Admin'
                          })}
                        </span>
                      ) : null}
                      <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                        {String(status)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {shift.startedAt
                      ? formatDateTime12Hour(String(shift.startedAt))
                      : '-'}
                    {' – '}
                    {shift.endedAt
                      ? formatDateTime12Hour(String(shift.endedAt))
                      : t('visitLogs.inProgress', {
                          defaultValue: 'In progress'
                        })}
                  </p>
                </button>
              );
            })}
            {totalPages > 1 ? (
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {t('visitLogs.pageOf', {
                    page,
                    totalPages,
                    total,
                    defaultValue: `Page ${page} of ${totalPages} · ${total} shifts`
                  })}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    title={t('common:buttons.previous', {
                      defaultValue: 'Previous'
                    })}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    isDisabled={page <= 1}
                  />
                  <Button
                    variant="outline"
                    title={t('common:buttons.next', { defaultValue: 'Next' })}
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    isDisabled={page >= totalPages}
                  />
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Modal>

      {detailShift ? (
        <CompletedShiftsModal
          isOpen
          onClose={() => setDetailShift(null)}
          dspId={detailShift.dspId}
          dspName={detailShift.dspName}
          initialShiftId={detailShift.visitId}
        />
      ) : null}
    </>
  );
};

export default ClientVisitLogsModal;
