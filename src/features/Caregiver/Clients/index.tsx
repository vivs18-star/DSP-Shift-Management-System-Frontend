import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useGetPatientListOffline } from '@api/patient';
import { IClient } from '@api/types/patient.dto';
import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { ClientGridSkeleton } from '@lib/Common/Skeleton';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { currentUser } from '@redux/ducks/user';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import {
  matchPath,
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams
} from 'react-router-dom';

import ClientCard from './ClientCard';

/** Session key that keeps the chosen Grid / List mode across remounts. */
const CLIENTS_VIEW_MODE_STORAGE_KEY = 'dsp-my-clients-view-mode';
/** URL query param (`?view=list`) that holds the active Grid / List mode. */
const CLIENTS_VIEW_MODE_PARAM = 'view';

const parseViewMode = (value: string | null): boolean | null => {
  if (value === 'list') return true;
  if (value === 'grid') return false;
  return null;
};

const readStoredListView = (): boolean => {
  try {
    return (
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(CLIENTS_VIEW_MODE_STORAGE_KEY) === 'list'
    );
  } catch {
    return false;
  }
};

const storeListView = (isList: boolean) => {
  try {
    window.sessionStorage.setItem(
      CLIENTS_VIEW_MODE_STORAGE_KEY,
      isList ? 'list' : 'grid'
    );
  } catch {
    // Storage unavailable (private mode): keep the choice in memory only.
  }
};

const Clients = ({
  isDashboard = false,
  embedded = false
}: {
  isDashboard?: boolean;
  embedded?: boolean;
}) => {
  const { t } = useTranslation('dsp');
  const user = useSelector(currentUser);
  const navigate = useNavigate();
  const { isMobileLayout } = useResponsiveLayout();
  const location = useLocation();

  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');

  // The URL (`?view=list|grid`) seeds the mode on mount (and wins over the
  // remembered choice), so it survives reloads and is visible in the address bar.
  const urlListView = isDashboard
    ? null
    : parseViewMode(searchParams.get(CLIENTS_VIEW_MODE_PARAM));

  // Local state is what the page renders from. The click updates it at once;
  // the URL is only kept in sync. Rendering straight from the URL let a stale
  // `?view=grid` (router navigation still pending, or not applied) override
  // the click, so the List button did nothing (#993 / #994).
  const [isListView, setIsListView] = useState<boolean>(
    () => urlListView ?? readStoredListView()
  );
  const urlListViewRef = useRef(urlListView);
  const navigationType = useNavigationType();

  // Follow the URL when it moves on its own (back / forward, a link to
  // `?view=…`). The page writes the mode itself with `replace`, and those
  // writes reach the router later (router navigations run in a transition):
  // a late echo of an earlier click must never undo the mode the user just
  // picked — that left the grid (and its highlight) showing after "List view"
  // was clicked (#1010).
  useEffect(() => {
    if (urlListViewRef.current === urlListView) return;
    urlListViewRef.current = urlListView;
    if (urlListView === null || navigationType === 'REPLACE') return;
    setIsListView(urlListView);
    storeListView(urlListView);
  }, [urlListView, navigationType]);

  const selectListView = useCallback(
    (isList: boolean) => {
      setIsListView(isList);
      storeListView(isList);
      if (isDashboard) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set(CLIENTS_VIEW_MODE_PARAM, isList ? 'list' : 'grid');
          return next;
        },
        { replace: true }
      );
    },
    [isDashboard, setSearchParams]
  );

  const { isSyncing, initialSyncSettled } = useOfflineSync();
  const {
    data: shiftData,
    isLoading,
    isError,
    refetch
  } = useGetPatientListOffline();
  const cachedClients = useMemo(
    () => (Array.isArray(shiftData) ? shiftData : []),
    [shiftData]
  );

  const data = useMemo(() => {
    let result: IClient[] = [];
    if (user.role?.slug === USER_ROLE.ADMIN) {
      // Admin logic if needed
    } else {
      result = isDashboard ? cachedClients.slice(0, 4) : [...cachedClients];
    }

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter((item: IClient) => {
        const fullName =
          `${item.firstName || ''} ${item.lastName || ''}`.toLowerCase();
        return (
          fullName.includes(lowerQuery) ||
          item.phone?.toLowerCase().includes(lowerQuery) ||
          item.address?.toLowerCase().includes(lowerQuery)
        );
      });
    }

    result = result.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return result;
  }, [cachedClients, searchQuery, isDashboard, user.role?.slug]);

  // Placeholders only while there is nothing to show yet: the first local
  // read, or the first sync of the session that downloads the client list.
  // A background sync (resume, reconnect, visit saved) must never hide the
  // clients already on the device; `initialSyncSettled` is bounded by a
  // failsafe so the wait can not last forever.
  const isWaitingForFirstSync =
    isSyncing && !initialSyncSettled && cachedClients.length === 0;
  const showSkeleton = isLoading || (!isError && isWaitingForFirstSync);
  const showError = isError && cachedClients.length === 0;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  /** "Clear search" always brings the full, unfiltered list back (#1009). */
  const handleSearchClear = useCallback(() => {
    setSearchQuery('');
  }, []);

  /**
   * The visible "Clear search" action in the empty state: resets the search
   * state directly (no synthetic DOM events), so the full list comes back and
   * the box is emptied even when no client matched (#1009).
   */
  const handleEmptyStateClear = useCallback(() => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  }, []);

  const isSearchActive = searchQuery.length > 0;

  const routeEntry = Object.entries(ROUTES).find(([, route]) =>
    matchPath(route.path, location.pathname)
  );
  const routeKey = routeEntry?.[0];
  const routeData = routeEntry?.[1];
  const routeTitle = routeKey
    ? t(`routes:${routeKey}`, {
        defaultValue: routeData?.headerName || t('clients.dashboardFallback')
      })
    : t('clients.dashboardFallback');

  const useListLayout = isListView && !isDashboard;
  const gridColumnsClassName = isDashboard
    ? 'grid-cols-1 md:grid-cols-2'
    : 'grid-cols-2';

  return (
    <div className="flex flex-col gap-5">
      {isMobileLayout && !isDashboard && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icon
              name="backarrow"
              onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
              className="icon-wrapper w-4 h-4"
            />
            <h1 className="text-base sm:text-lg font-semibold leading-7 text-foreground">
              {routeTitle}
            </h1>
          </div>
        </div>
      )}
      <div
        className={clsx(
          isDashboard && !embedded
            ? 'bg-card border border-border rounded-2xl p-5 sm:p-0 sm:rounded-none sm:border-0 sm:bg-transparent'
            : ''
        )}
      >
        {isDashboard && !embedded && (
          <h4 className="text-xl font-semibold leading-7 text-foreground mb-2.5">
            {t('clients.myClients')}
          </h4>
        )}
        {!isDashboard && (
          <div className="flex items-center flex-wrap gap-5 mb-5">
            <InputField
              type="Search"
              placeholder={t('clients.searchPlaceholder')}
              icon="search"
              iconFirst
              iconClassName="text-muted-foreground"
              onChange={handleSearchChange}
              onClear={handleSearchClear}
              value={searchQuery}
              inputRef={searchInputRef}
              parentClassName="w-full sm:w-auto sm:flex-1"
            />
            <ViewModeToggle
              isListView={isListView}
              onSelectGrid={() => selectListView(false)}
              onSelectList={() => selectListView(true)}
            />
          </div>
        )}
        {showSkeleton ? (
          <ClientGridSkeleton
            count={isDashboard ? 4 : 6}
            columnsClassName={
              useListLayout ? 'grid-cols-1' : gridColumnsClassName
            }
          />
        ) : showError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 text-center text-muted-foreground"
          >
            <span>
              {t('clients.loadFailed', {
                defaultValue: 'Could not load your clients.'
              })}
            </span>
            <Button
              type="button"
              variant="outline"
              title={t('clients.retry', { defaultValue: 'Try again' })}
              onClick={() => void refetch()}
              className="rounded-10px py-2! px-4!"
            />
          </div>
        ) : (
          <div
            data-testid="clients-list"
            data-layout={useListLayout ? 'list' : 'grid'}
            className={clsx(
              useListLayout
                ? 'flex flex-col gap-2.5'
                : clsx('grid gap-2.5 md:gap-5', gridColumnsClassName)
            )}
          >
            {data.length > 0 ? (
              data.map((client, index) => (
                <ClientCard
                  key={client.id ?? index}
                  client={client}
                  layout={useListLayout ? 'list' : 'grid'}
                />
              ))
            ) : (
              <div className="flex flex-col items-center gap-3 text-center text-muted-foreground col-span-full">
                <span>{t('clients.noClients')}</span>
                {isSearchActive && !isDashboard && (
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="clients-clear-search"
                    title={t('clients.clearSearch', {
                      defaultValue: 'Clear search'
                    })}
                    onClick={handleEmptyStateClear}
                    className="rounded-10px py-2! px-4!"
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Clients;
