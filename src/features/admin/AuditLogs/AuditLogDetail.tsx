import { useGetActivityLogById } from '@api/activityLog';
import { useGetAuditLogById } from '@api/auditLog';
import { ActivityLogDTO } from '@api/types/activityLog.dto';
import { AuditLogDTO } from '@api/types/auditLog.dto';
import { ROUTES } from '@constant/routesPath';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';

import { formatDateTime12Hour } from '@/helper/dateUtils';

const SectionCard = ({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="bg-card rounded-xl border border-border shadow-sm p-6 flex flex-col gap-4">
    <h3 className="text-lg font-bold text-foreground border-b border-border pb-3 font-outfit">
      {title}
    </h3>
    <div className="flex flex-col gap-3">{children}</div>
  </div>
);

const DetailItem = ({
  label,
  value,
  valueClass
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) => (
  <div className="flex justify-between items-start gap-4">
    <span className="text-muted-foreground font-medium whitespace-nowrap min-w-[140px]">
      {label} :
    </span>
    <span
      className={clsx(
        'text-foreground font-medium text-right break-all',
        valueClass
      )}
    >
      {value || '-'}
    </span>
  </div>
);

const actorName = (log: ActivityLogDTO, fallback: string): string =>
  `${log.actorUser?.firstName || ''} ${log.actorUser?.lastName || ''}`.trim() ||
  fallback;

const AuditLogDetail = () => {
  const { t } = useTranslation('auditLogs');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isActivitySource = searchParams.get('source') === 'activity';
  const activityFromState = (
    location.state as { activityLog?: ActivityLogDTO } | null
  )?.activityLog;
  const { data: apiResponse, isLoading: isHttpLoading } = useGetAuditLogById(
    id || '',
    !isActivitySource
  );
  const { data: activityResponse, isLoading: isActivityLoading } =
    useGetActivityLogById(id || '', isActivitySource && !activityFromState);

  const log = apiResponse?.data as AuditLogDTO | undefined;
  const activityLog =
    activityFromState ?? (activityResponse?.data as ActivityLogDTO | undefined);
  const isLoading = isActivitySource
    ? !activityLog && isActivityLoading
    : isHttpLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Icon name="logo" className="animate-spin w-10 h-10 opacity-20" />
      </div>
    );
  }

  if (isActivitySource ? !activityLog : !log) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        {t('detail.notFound')}
      </div>
    );
  }

  const isSuccess = isActivitySource
    ? (activityLog?.status || '').toUpperCase() !== 'FAILED'
    : (log?.responseStatusCode ?? 0) >= 200 &&
      (log?.responseStatusCode ?? 0) < 300;
  const titleId = (isActivitySource ? activityLog?.id : log?.id)?.substring(
    0,
    8
  );

  return (
    <div className="flex flex-col gap-6 animate-fadeIn pb-10">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span
            className="cursor-pointer hover:text-primarybtn"
            onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
          >
            {t('detail.dashboard')}
          </span>
          <span>/</span>
          <span
            className="cursor-pointer hover:text-primarybtn"
            onClick={() => navigate(ROUTES.ADMIN_AUDIT_LOGS.path)}
          >
            {t('detail.auditLogs')}
          </span>
          <span>/</span>
          <span className="text-muted-foreground font-medium font-outfit">
            {t('detail.title')}
          </span>
        </div>

        <div className="flex items-center justify-between mt-2">
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => navigate(-1)}
          >
            <div className="p-2 rounded-full bg-card border border-border group-hover:bg-primarybtn group-hover:text-white group-hover:border-primarybtn transition-all">
              <Icon name="backarrow" className="w-4 h-4" />
            </div>
            <h2 className="text-xl font-bold text-foreground font-outfit">
              {t('detail.titleWithId', { id: titleId })}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={clsx(
                'px-4 py-1.5 rounded-full font-bold text-xs uppercase tracking-wider',
                isSuccess
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400 border border-Green-100'
                  : 'bg-red-50 dark:bg-red-900/40 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-800'
              )}
            >
              {isSuccess ? 'SUCCESS' : 'FAILED'}
            </span>
            {!isActivitySource && log ? (
              <span className="px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 border border-emerald-100 font-bold text-xs">
                {log.responseStatusCode}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isActivitySource && activityLog ? (
          <SectionCard title={t('detail.activityDetails')}>
            <DetailItem
              label={t('detail.username')}
              value={actorName(activityLog, t('system'))}
            />
            <DetailItem
              label={t('detail.description')}
              value={activityLog.description || activityLog.action}
            />
            <DetailItem label={t('detail.action')} value={activityLog.action} />
            <DetailItem
              label={t('detail.resource')}
              value={activityLog.resource}
            />
            <DetailItem
              label={t('detail.status')}
              value={activityLog.status}
              valueClass={
                isSuccess
                  ? 'text-green-700 dark:text-green-400 font-bold'
                  : 'text-red-500 font-bold'
              }
            />
          </SectionCard>
        ) : log ? (
          <SectionCard title={t('detail.apiDetails')}>
            <DetailItem
              label={t('detail.serviceName')}
              value={log.serviceName}
            />
            <DetailItem
              label={t('detail.operationType')}
              value={log.operationType}
            />
            <DetailItem
              label={t('detail.requestUrl')}
              value={log.requestUrl}
              valueClass="text-blue-500 underline text-xs"
            />
            <DetailItem
              label={t('detail.method')}
              value={log.requestMethod}
              valueClass={clsx(
                'px-2 py-0.5 rounded text-[10px] font-bold inline-block',
                log.requestMethod === 'POST'
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                  : 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
              )}
            />
            <DetailItem
              label={t('detail.statusCode')}
              value={log.responseStatusCode}
              valueClass="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 text-xs font-bold"
            />
            <DetailItem
              label={t('detail.success')}
              value={isSuccess ? 'SUCCESS' : 'FAILED'}
              valueClass={
                isSuccess
                  ? 'text-green-700 dark:text-green-400 font-bold'
                  : 'text-red-500 font-bold'
              }
            />
            {log.errorCode ? (
              <DetailItem
                label={t('detail.errorCode')}
                value={log.errorCode}
                valueClass="font-mono text-red-500"
              />
            ) : null}
            <DetailItem
              label={t('detail.duration')}
              value={`${log.durationMs}ms`}
            />
          </SectionCard>
        ) : null}

        <div className="flex flex-col gap-6">
          <SectionCard title={t('detail.timestamps')}>
            <DetailItem
              label={t('detail.createdAt')}
              value={formatDateTime12Hour(
                (isActivitySource ? activityLog?.createdAt : log?.createdAt) ??
                  ''
              )}
            />
            {!isActivitySource && log ? (
              <DetailItem
                label={t('detail.updatedAt')}
                value={formatDateTime12Hour(log.updatedAt)}
              />
            ) : null}
          </SectionCard>

          <SectionCard title={t('detail.errorMessage')}>
            <div
              className={clsx(
                'font-mono text-xs whitespace-pre-wrap',
                (isActivitySource ? !isSuccess : Boolean(log?.errorMessage))
                  ? 'text-red-500'
                  : 'text-muted-foreground'
              )}
            >
              {isActivitySource
                ? isSuccess
                  ? '-'
                  : activityLog?.description || activityLog?.action || '-'
                : log?.errorMessage || '-'}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

export default AuditLogDetail;
