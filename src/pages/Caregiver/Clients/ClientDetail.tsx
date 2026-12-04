import { useState } from 'react';

import { useGetClientById } from '@api/patient';
import { isClientId, unwrapClient } from '@api/utils/clientId';
import { ROUTES } from '@constant/routesPath';
import ClientFormTabBar from '@features/admin/Clients/components/ClientFormTabBar';
import ClientChecklistTab from '@features/Caregiver/Clients/ClientChecklistTab';
import ClientDetail from '@features/Caregiver/Clients/ClientDetail';
import HomeVisits from '@features/Caregiver/HomeVisits';
import Icon from '@lib/Common/Icon';
import { DspClientDetailPageSkeleton } from '@lib/Common/Skeleton';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

const DSP_CLIENT_TABS = {
  information: 'information',
  checklist: 'checklist'
} as const;

type DspClientTabId = (typeof DSP_CLIENT_TABS)[keyof typeof DSP_CLIENT_TABS];

/**
 * DSP client detail (`/dsp/my-clients/:id`). The page always keeps its own URL,
 * header and Information / Checklist tabs: a client that does not exist or is not
 * assigned to this DSP shows a "not found" state here instead of the clients list.
 */
const ClientDetailPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dsp');
  const [activeTab, setActiveTab] = useState<DspClientTabId>(
    DSP_CLIENT_TABS.information
  );

  const { id } = useParams<{ id: string }>();
  const clientId = id?.trim() ?? '';
  // Client ids are UUIDs: an id like `1` can never resolve to a client, so it
  // goes straight to "not found" instead of waiting on the API (#1003). The
  // request could only fail (400 from the UUID column, or a network/CORS
  // error), and that failure must not turn into a load-error card (#1011).
  const hasValidClientId = isClientId(clientId);
  const {
    data: clientPayload,
    isLoading,
    isError,
    error,
    refetch,
    isFetching
  } = useGetClientById(clientId, hasValidClientId);
  // Online, the query holds the API envelope (`{ success, message, data }`);
  // offline it holds `{ data: client }`. Rendering the envelope itself left
  // the header, info rows and notes blank for a real client (#1003).
  const client = unwrapClient(clientPayload);

  if (hasValidClientId && isLoading && !client) {
    return <DspClientDetailPageSkeleton />;
  }

  // A 404 (or a 400 for an id the server rejects) means "not yours / does not
  // exist"; anything else (timeout, network, server error) is a load failure
  // the user can retry.
  const errorStatus = isAxiosError(error) ? error.response?.status : undefined;
  const isNotFoundError = errorStatus === 404 || errorStatus === 400;
  const hasLoadError =
    hasValidClientId && !client && isError && !isNotFoundError;

  const goToClients = () => navigate(ROUTES.CLIENTS.path);

  const tabs = [
    {
      id: DSP_CLIENT_TABS.information,
      label: t('clientDetail.tabs.information')
    },
    {
      id: DSP_CLIENT_TABS.checklist,
      label: t('clientDetail.tabs.checklist')
    }
  ];

  const notFound = (
    <div
      role="status"
      data-testid="dsp-client-not-found"
      className="bg-card border border-border rounded-[10px] mb-5 p-5 flex flex-col items-center gap-3 text-center"
    >
      <h2 className="text-[16px] font-semibold text-grey500">
        {t('clientDetail.notFound.title')}
      </h2>
      <p className="text-[13px] text-muted-foreground">
        {t('clientDetail.notFound.description')}
      </p>
      <button
        type="button"
        data-testid="dsp-client-not-found-back"
        onClick={goToClients}
        className="h-8 rounded-md bg-dsp-cta px-3 text-xs font-semibold text-on-brand hover:bg-dsp-cta/90 sm:text-sm"
      >
        {t('clientDetail.backToClients')}
      </button>
    </div>
  );

  const loadError = (
    <div
      role="alert"
      data-testid="dsp-client-load-error"
      className="bg-card border border-border rounded-[10px] mb-5 p-5 flex flex-col items-center gap-3 text-center"
    >
      <h2 className="text-[16px] font-semibold text-grey500">
        {t('clientDetail.loadError.title', {
          defaultValue: 'Could not load this client'
        })}
      </h2>
      <p className="text-[13px] text-muted-foreground">
        {t('clientDetail.loadError.description', {
          defaultValue: 'Check your connection and try again.'
        })}
      </p>
      <button
        type="button"
        onClick={() => void refetch()}
        disabled={isFetching}
        className="h-8 rounded-md bg-dsp-cta px-3 text-xs font-semibold text-on-brand hover:bg-dsp-cta/90 disabled:opacity-60 sm:text-sm"
      >
        {t('clientDetail.loadError.retry', { defaultValue: 'Try again' })}
      </button>
    </div>
  );

  const renderTabContent = () => {
    if (hasLoadError) return loadError;
    if (!hasValidClientId || !client) return notFound;
    if (activeTab === DSP_CLIENT_TABS.checklist) {
      return <ClientChecklistTab clientId={clientId} />;
    }
    return (
      <>
        <ClientDetail client={client} />
        <HomeVisits clientId={clientId} />
      </>
    );
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-center relative text-center w-full mb-4 md:justify-start md:pl-[30px] lg:pl-[34px]">
        <button
          type="button"
          onClick={goToClients}
          aria-label={t('clientDetail.backToClients')}
          title={t('clientDetail.backToClients')}
          className="absolute top-[50%] translate-y-[-50%] left-0"
        >
          <Icon
            name="arrowLeft"
            stroke="2"
            className="size-[24px] stroke-grey500 lg:size-[26px]"
          />
        </button>
        <h1 className="inline-block text-[14px] font-semibold text-grey500 lg:text-[18px]">
          {t('clientDetail.title')}
        </h1>
      </div>
      <ClientFormTabBar
        tabs={tabs}
        activeId={activeTab}
        onChange={(tabId) => setActiveTab(tabId as DspClientTabId)}
        variant="pills"
        className="px-0! sm:px-0! mb-2"
      />
      {renderTabContent()}
    </div>
  );
};

export default ClientDetailPage;
