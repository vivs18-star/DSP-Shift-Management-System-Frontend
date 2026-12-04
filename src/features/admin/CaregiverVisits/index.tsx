import { useEffect, useState } from 'react';

import { useFetchAllVisits } from '@api/newShift';
import { AllVisitsResponse } from '@api/types/visits.dto';
import { useGetManyUserByIds } from '@api/user';
import { ROUTES } from '@constant/routesPath';
import AppointmentCard, {
  AppointmentCardProps
} from '@features/Caregiver/HomeVisits/AppointmentCard';
import { combineName } from '@helper/index';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

interface VisitQueryParams {
  page: number;
  limit: number;
  dspId?: string;
  startDate?: string;
  endDate?: string;
  columns?: string[];
}

interface FilterSelectOption {
  value: string;
}

interface CaregiverVisitsFilterState {
  dspId?: FilterSelectOption[];
  clientId?: FilterSelectOption[];
  startDate?: string;
  endDate?: string;
}

const CaregiverVisits = () => {
  const { t } = useTranslation('caregiverVisits');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const location = useLocation();
  const filterItems = location.state as CaregiverVisitsFilterState | undefined;

  const dspIds = filterItems?.dspId?.map((item) => item.value);
  const clientIds = filterItems?.clientId?.map((item) => item.value);
  const startDate = filterItems?.startDate;
  const endDate = filterItems?.endDate;

  const { data: caregiverData } = useGetManyUserByIds(
    {
      ids: dspIds || [],
      columns: ['firstName', 'lastName']
    },
    !!dspIds?.length
  );
  const caregiverNames =
    caregiverData?.map((item) =>
      combineName({
        names: [item?.firstName, item?.lastName]
      })
    ) ?? [];

  const handleStartDateChange = (date: Date | string) => {
    const newParams = new URLSearchParams(searchParams);
    if (date) {
      newParams.set('startDate', moment(date).format('YYYY-MM-DD'));
    } else {
      newParams.delete('startDate');
    }
    setSearchParams(newParams);
  };

  const handleEndDateChange = (date: Date | string) => {
    const newParams = new URLSearchParams(searchParams);
    if (date) {
      newParams.set('endDate', moment(date).format('YYYY-MM-DD'));
    } else {
      newParams.delete('endDate');
    }
    setSearchParams(newParams);
  };

  const [isListView, setIsListView] = useState(false);

  const columnsToFetch = [
    'caregiver',
    'patient',
    'startedAt',
    'endedAt',
    'submittedAt',
    'address',
    'serviceType',
    'status',
    'draft'
  ];

  const { apiData, currentPage, pageSize, setCurrentPage, setPageSize } =
    useTableManagement<
      AllVisitsResponse[],
      VisitQueryParams,
      ReturnType<typeof useFetchAllVisits>
    >({
      apiCall: (params) =>
        useFetchAllVisits(true, {
          ...params,
          dspId: dspIds || undefined,
          clientId: clientIds || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          columns: columnsToFetch
        }),
      initialQueryParams: {
        page: 1,
        limit: 10
      }
    });

  const qData = apiData?.data;
  const rows = qData?.rows || [];
  const total = qData?.total || 0;

  const transformedData: AppointmentCardProps[] = rows.map((visit) => ({
    id: visit.id,
    clientName:
      [visit.patient?.firstName, visit.patient?.lastName]
        .filter(Boolean)
        .join(' ') || t('notAvailable'),
    address: visit.address,
    startedAt: visit.startedAt,
    endedAt: visit.endedAt,
    serviceType: visit.serviceType,
    synced: 1,
    status: visit.status,
    draft: visit?.draft || false
  }));
  const { isMobileLayout } = useResponsiveLayout();
  const [dspListLength, setDspListLength] = useState(3);
  useEffect(() => {
    if (isMobileLayout) {
      setDspListLength(1);
    } else {
      setDspListLength(3);
    }
  }, [isMobileLayout]);

  return (
    <div className="w-full">
      <div className="w-full flex items-center flex-wrap gap-3.5 sm:gap-5 mb-5">
        <div className="flex items-start gap-2 mr-auto w-full lg:w-auto">
          <Icon
            name="backarrow"
            onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
            className="cursor-pointer mt-[3px]"
          />
          <Tooltip
            content={
              <>
                <div className="">{`${caregiverNames.join(', ')}`}</div>
              </>
            }
            placement={'bottom-start'}
          >
            <h4 className="text-base font-semibold leading-5 text-foreground">
              {t('dsp')}{' '}
              {caregiverNames.length > 0 &&
                `${caregiverNames.slice(0, dspListLength).join(', ')}`}
              {caregiverNames.length > dspListLength &&
                ` ${t('moreCount', { count: caregiverNames.length - dspListLength })}`}
            </h4>
          </Tooltip>
        </div>
        <ViewModeToggle
          isListView={isListView}
          onSelectGrid={() => setIsListView(false)}
          onSelectList={() => setIsListView(true)}
        />
        <CustomDatePicker
          selected={startDate ? moment(startDate).toDate() : null}
          onChange={handleStartDateChange}
          placeholderText={t('datePlaceholder')}
          parentClassName="sm:!w-[calc(50%-10px)] md:!w-44 ml-auto lg:ml-0"
          isClearable
        />
        <CustomDatePicker
          selected={endDate ? moment(endDate).toDate() : null}
          onChange={handleEndDateChange}
          placeholderText={t('datePlaceholder')}
          parentClassName="sm:!w-[calc(50%-10px)] md:!w-44"
          isClearable
        />
      </div>

      {transformedData.length > 0 ? (
        <>
          <div
            className={clsx(
              'grid gap-2.5 md:gap-5',
              isListView ? 'grid-cols-1' : 'grid-cols-2'
            )}
          >
            {transformedData.map((visit) => (
              <AppointmentCard key={visit.id} adminCard={true} {...visit} />
            ))}
          </div>

          <ServerListPagination
            totalCount={total}
            pageIndex={currentPage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-5 px-5 py-10 bg-card border border-border rounded-14px">
          <Icon
            name="noresultfound"
            className="icon-wrapper w-12 h-12 text-muted-foreground"
          />
          <div className="flex flex-col gap-2.5 items-center">
            <h3 className="text-xl text-muted-foreground font-semibold text-center">
              {t('empty.title')}
            </h3>
            <p className="text-base text-muted-foreground leading-6 font-normal text-center">
              {t('empty.description')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CaregiverVisits;
