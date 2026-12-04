import { useMemo, useState } from 'react';

import { useLocalVisits } from '@api/newShift';
import { useGetPatientListOffline } from '@api/patient';
import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import Modal from '@lib/Common/Modal';
import { DashboardListSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { getNextShiftForClient } from '../utils/clientShiftLookup';
import { dspDashboardTokens } from '../utils/dashboardTokens';

import type { IClient } from '@api/types/patient.dto';

const DEFAULT_CLIENT_LIMIT = 4;

export type ClientListFilter = 'all' | 'pending' | 'urgent';

type ClientRowProps = {
  client: IClient;
  onAddShift: (client: IClient) => void;
};

const ClientRow = ({ client, onAddShift }: ClientRowProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { data: visits = [] } = useLocalVisits();
  const nextShift = useMemo(
    () => getNextShiftForClient(visits, client.id),
    [visits, client.id]
  );
  const shiftStart = nextShift?.scheduledStartAt || nextShift?.startedAt;

  return (
    <div className="border-b border-mediumDarkBorder mb-[15px] pb-[15px] last:border-b-0 last:mb-0 last:pb-0 sm:flex sm:justify-between dark:border-border">
      <div className="flex items-center gap-3 mb-[14px]">
        <button
          type="button"
          onClick={() =>
            navigate(ROUTES.CLIENT_DETAIL.path.replace(':id', client.id))
          }
          className="shrink-0 cursor-pointer"
        >
          <Image
            imgPath=""
            firstName={client.firstName}
            lastName={client.lastName}
            className={clsx(
              'overflow-hidden rounded-full',
              dspDashboardTokens.avatarLg
            )}
            initialClassName={dspDashboardTokens.avatarInitialLg}
          />
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() =>
              navigate(ROUTES.CLIENT_DETAIL.path.replace(':id', client.id))
            }
            className="w-full cursor-pointer text-left"
          >
            <p className="text-[16px] font-medium text-foreground truncate dark:text-[#ffffff]">
              {client.firstName} {client.lastName}
            </p>
            <p className="text-xs text-foreground line-clamp-1 dark:text-[#ffffff]">
              {client.address || t('dashboard.addressNotAvailable')}
            </p>
            {/* <div className="flex items-start gap-1 mt-0.5">
              <Icon
                name="location"
                className={clsx(
                  'icon-wrapper text-muted-foreground shrink-0 mt-0.5',
                  dspDashboardTokens.mapPin
                )}
              />
              <p className="text-xs text-muted-foreground line-clamp-1">
                {client.address || 'Address not available'}
              </p>
            </div> */}
          </button>
          <div className="mt-[2px] sm:hidden">
            {shiftStart ? (
              <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand400 dark:text-dsp-link">
                {formatDateTime12Hour(shiftStart)}
              </span>
            ) : (
              <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand400 dark:text-dsp-link">
                {t('dashboard.noUpcomingShift')}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="inline-block">
        <div className="hidden text-right sm:block ml-auto mb-[5px]">
          {shiftStart ? (
            <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand500 dark:text-dsp-link">
              {formatDateTime12Hour(shiftStart)}
            </span>
          ) : (
            <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link dark:bg-brand500 dark:text-dsp-link">
              {t('dashboard.noUpcomingShift')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddShift(client);
            }}
            className={clsx(
              'inline-flex items-center text-[10px] font-medium border-[1px] border-mediumDarkBorder text-foreground h-[26px] px-[14px] rounded-[4px] dark:border-base200 dark:text-[#ffffff]',
              ''
            )}
          >
            <Icon
              name="plus"
              strokeWidth="2"
              className="icon-wrapper size-[14px] mr-[5px] stroke-grey500"
            />
            <span className="inline-block">
              {t('dashboard.quickActions.addNewShift')}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(ROUTES.CLIENT_DETAIL.path.replace(':id', client.id))
            }
            // className={clsx(
            //   'size-[30px] rounded-[4px] flex items-center justify-center border-[1px] border-mediumDarkBorder',
            //   dspDashboardTokens.profileBtn
            // )}
            className={clsx(
              'size-[26px] p-[5px] rounded-[4px] flex items-center justify-center border-[1px] border-mediumDarkBorder dark:border-base200'
            )}
            aria-label={t('dashboard.viewClientProfile')}
          >
            <Icon
              name="users"
              className="icon-wrapper size-full"
              // className={clsx('icon-wrapper', dspDashboardTokens.mapPin)}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

const DashboardClientList = ({
  clientFilter = 'all',
  limit = DEFAULT_CLIENT_LIMIT
}: {
  clientFilter?: ClientListFilter;
  limit?: number;
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const { openCreateShift } = useDspShiftModal();
  const { isSyncing } = useOfflineSync();
  const { data: clients = [], isLoading } = useGetPatientListOffline();
  const { data: visits = [] } = useLocalVisits();
  const [confirmClient, setConfirmClient] = useState<IClient | null>(null);

  const visibleClients = useMemo(() => {
    const sorted = [...clients].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const filtered =
      clientFilter === 'all'
        ? sorted
        : sorted.filter((client) => {
            const hasUpcoming = Boolean(
              getNextShiftForClient(visits, client.id)
            );
            return clientFilter === 'urgent' ? hasUpcoming : !hasUpcoming;
          });

    return filtered.slice(0, limit);
  }, [clients, clientFilter, limit, visits]);

  const handleConfirmShift = () => {
    if (!confirmClient) return;
    setConfirmClient(null);
    openCreateShift(confirmClient.id);
  };

  const isContentLoading = isLoading || isSyncing;

  const emptyMessage =
    clientFilter === 'all'
      ? t('clients.noClients')
      : clientFilter === 'pending'
        ? t('dashboard.noPendingClients')
        : t('dashboard.noUrgentClients');

  return (
    <>
      <div className="relative">
        {isContentLoading ? (
          <DashboardListSkeleton count={DEFAULT_CLIENT_LIMIT} />
        ) : visibleClients.length > 0 ? (
          <div>
            {visibleClients.map((client) => (
              <ClientRow
                key={client.id}
                client={client}
                onAddShift={setConfirmClient}
              />
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-muted-foreground py-8">
            {emptyMessage}
          </p>
        )}
      </div>

      <Modal
        isOpen={Boolean(confirmClient)}
        onClose={() => setConfirmClient(null)}
        title={t('dashboard.startNewShift')}
        titleClassName="text-[16px]! sm:text-[20px]!"
        parentTitleInnerClassName="flex items-center justify-between"
        footer={
          <>
            <div className="grid grid-cols-2 gap-[15px] w-full">
              <button
                onClick={() => setConfirmClient(null)}
                className={`w-full h-[38px] cursor-pointer whitespace-pre px-[14px] text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] dark:border-base200`}
              >
                <span className="inline-block">
                  {t('common:buttons.cancel')}
                </span>
              </button>

              <button
                onClick={handleConfirmShift}
                className={`w-full h-[38px] cursor-pointer whitespace-pre px-[14px] text-[14px] bg-dsp-cta text-on-brand font-medium border-[1px] border-dsp-cta rounded-[6px] flex items-center justify-center md:h-[42px]`}
              >
                <Icon
                  name="send"
                  strokeWidth="2"
                  className="size-[14px] stroke-[#ffffff] mr-2"
                />
                <span className="inline-block">
                  {t('dashboard.startShift')}
                </span>
              </button>
            </div>
          </>
        }
      >
        {confirmClient && (
          <div className="flex flex-col items-center text-center gap-4 py-[20px]">
            <div className="size-[50px] rounded-full bg-dsp-cta/5 flex items-center justify-center">
              <Icon
                name="info"
                strokeWidth="2"
                className="size-full p-2.5 stroke-dsp-link"
              />
            </div>
            <p className="text-[16px] text-center text-grey500">
              {t('dashboard.confirmStartShiftPrefix')}{' '}
              <b>
                {confirmClient.firstName} {confirmClient.lastName}
              </b>
              {t('dashboard.confirmStartShiftSuffix')}
            </p>
          </div>
        )}
      </Modal>
    </>
  );
};

export default DashboardClientList;
