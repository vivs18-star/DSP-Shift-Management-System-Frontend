import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useGetTrainingHubCatalog,
  useGetTrainingHubRecent
} from '@api/trainingHub';
import { TRAINING_CONTENT_CATEGORIES } from '@features/admin/TrainingHub/utils/trainingHubShared';
import {
  readTrainingProgress,
  TRAINING_PROGRESS_EVENT,
  type TrainingProgress
} from '@features/Caregiver/Dashboard/utils/trainingProgress';
import { useHelpChat } from '@features/help-chat/HelpChatProvider';
import {
  markTrainingLaunchedFromHub,
  persistActiveTrainingSession
} from '@features/Training/dspTrainingShared';
import { useDebounce } from '@hooks/useDebounce';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { currentUser } from '@redux/ducks/user';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import TrainingHubCategoryCards from './components/TrainingHubCategoryCards';
import TrainingHubContinueCard from './components/TrainingHubContinueCard';
import TrainingHubContinueWatchingBar from './components/TrainingHubContinueWatchingBar';
import TrainingHubRecentList from './components/TrainingHubRecentList';
import TrainingHubUpdatedCard from './components/TrainingHubUpdatedCard';
import TrainingHubWelcomeBanner from './components/TrainingHubWelcomeBanner';
import { toTrainingContentList } from './utils/normalizeTrainingContent';
import {
  listInProgressVideoWatches,
  VIDEO_WATCH_PROGRESS_EVENT,
  videoWatchPercent
} from './utils/videoWatchProgress';

import type {
  TrainingContentCategory,
  TrainingContentDTO,
  TrainingContentType
} from '@api/types/trainingHub.dto';

const TYPE_FILTERS: Array<TrainingContentType | ''> = [
  '',
  'VIDEO',
  'SELF_GUIDED',
  'SOP_GUIDE',
  'QUICK_RESOURCE'
];

const VIEW_ALL_THRESHOLD = 3;
const EMPTY_CONTENT: TrainingContentDTO[] = [];

const sameProgress = (a: TrainingProgress, b: TrainingProgress) =>
  a.fullCompleted === b.fullCompleted &&
  a.modulesCompleted === b.modulesCompleted &&
  a.modulesTotal === b.modulesTotal;

const TrainingHubLanding = () => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const { t: tHelp } = useTranslation('helpChat');
  const navigate = useNavigate();
  const user = useSelector(currentUser);
  const userId = user?.id ?? '';
  const { openDrawer, requestLiveSupport } = useHelpChat();
  const catalogRef = useRef<HTMLElement | null>(null);
  const [q, setQ] = useState('');
  const debouncedQ = useDebounce(q.trim(), 300);
  const [typeFilter, setTypeFilter] = useState<TrainingContentType | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<
    TrainingContentCategory | ''
  >('');
  const [showAllContinue, setShowAllContinue] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [progress, setProgress] =
    useState<TrainingProgress>(readTrainingProgress);
  const [continueWatchingTick, setContinueWatchingTick] = useState(0);

  const catalogParams = useMemo(
    () => ({
      page: 1,
      q: debouncedQ || undefined,
      category: categoryFilter || undefined,
      limit: 100
    }),
    [debouncedQ, categoryFilter]
  );

  const { data, isLoading, isError, refetch } =
    useGetTrainingHubCatalog(catalogParams);
  const { data: recentData } = useGetTrainingHubRecent(12);

  // Odd payloads (envelope instead of list, null rows, unknown types) used to
  // throw during render and blank /training (#1057).
  const items = useMemo(
    () => (data ? toTrainingContentList(data) : EMPTY_CONTENT),
    [data]
  );
  const recent = useMemo(
    () => (recentData ? toTrainingContentList(recentData) : EMPTY_CONTENT),
    [recentData]
  );

  const catalogItems = useMemo(
    () =>
      typeFilter
        ? items.filter((item) => item.contentType === typeFilter)
        : items,
    [items, typeFilter]
  );

  useEffect(() => {
    const refresh = () => {
      const next = readTrainingProgress();
      setProgress((prev) => (sameProgress(prev, next) ? prev : next));
    };
    refresh();
    window.addEventListener(TRAINING_PROGRESS_EVENT, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(TRAINING_PROGRESS_EVENT, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const refreshWatch = () => setContinueWatchingTick((n) => n + 1);
    window.addEventListener(VIDEO_WATCH_PROGRESS_EVENT, refreshWatch);
    window.addEventListener('focus', refreshWatch);
    return () => {
      window.removeEventListener(VIDEO_WATCH_PROGRESS_EVENT, refreshWatch);
      window.removeEventListener('focus', refreshWatch);
    };
  }, []);

  const selfGuided = useMemo(
    () => items.filter((item) => item.contentType === 'SELF_GUIDED'),
    [items]
  );

  const continueItems = selfGuided;
  const continueWatchingItem = useMemo(() => {
    if (!userId || continueWatchingTick < 0) return null;
    const videosById = new Map<string, TrainingContentDTO>();
    for (const item of [...recent, ...items]) {
      if (item.contentType === 'VIDEO') videosById.set(item.id, item);
    }
    for (const watch of listInProgressVideoWatches(userId)) {
      const item = videosById.get(watch.contentId);
      if (item) {
        return { item, percent: videoWatchPercent(watch) };
      }
    }
    return null;
  }, [continueWatchingTick, items, recent, userId]);
  const inProgressVideoIds = useMemo(() => {
    if (!userId || continueWatchingTick < 0) return new Set<string>();
    return new Set(
      listInProgressVideoWatches(userId).map((watch) => watch.contentId)
    );
  }, [continueWatchingTick, userId]);
  const featuredContinue = continueItems[0] ?? null;
  const continueList = useMemo(
    () => (showAllContinue ? continueItems : continueItems.slice(0, 1)),
    [showAllContinue, continueItems]
  );
  const recentVisible = useMemo(
    () => (showAllRecent ? recent : recent.slice(0, 3)),
    [showAllRecent, recent]
  );

  const progressPercent = progress.fullCompleted
    ? 100
    : progress.modulesTotal
      ? Math.round((progress.modulesCompleted / progress.modulesTotal) * 100)
      : 0;

  const hasProgress = progress.fullCompleted || progress.modulesCompleted > 0;

  const categoryOptions = useMemo(
    () => [
      { label: t('filters.allCategories'), value: '' },
      ...TRAINING_CONTENT_CATEGORIES.map((value) => ({
        label: t(`trainingHub:categories.${value}`),
        value
      }))
    ],
    [t]
  );

  const selectedCategory = useMemo(
    () =>
      categoryOptions.find((opt) => opt.value === categoryFilter) ??
      categoryOptions[0],
    [categoryOptions, categoryFilter]
  );

  const launchSelfGuided = useCallback(
    (launchPath: string | null) => {
      const path = launchPath || '/training/dsp?mode=full';
      const url = new URL(path, window.location.origin);
      url.searchParams.set('from', 'training-hub');
      markTrainingLaunchedFromHub();
      if (
        url.searchParams.get('mode') === 'full' ||
        url.searchParams.get('mode') === 'module'
      ) {
        persistActiveTrainingSession(
          url.searchParams.get('mode') as 'full' | 'module'
        );
      } else {
        url.searchParams.set('mode', 'full');
        persistActiveTrainingSession('full');
      }
      navigate(`${url.pathname}${url.search}`);
    },
    [navigate]
  );

  const selectType = useCallback((type: TrainingContentType) => {
    setTypeFilter((prev) => (prev === type ? '' : type));
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const onCategoryChange = useCallback((option: unknown) => {
    setCategoryFilter(
      String((option as OptionTypeGlobal | null)?.value ?? '') as
        | TrainingContentCategory
        | ''
    );
  }, []);

  const onSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setQ(e.target.value);
    },
    []
  );

  const itemCta = useCallback(
    (item: TrainingContentDTO) => {
      if (item.contentType === 'SELF_GUIDED') {
        return hasProgress ? t('actions.continue') : t('actions.start');
      }
      if (item.contentType === 'VIDEO') {
        return inProgressVideoIds.has(item.id)
          ? t('actions.continueWatching')
          : t('actions.watch');
      }
      return t('actions.open');
    },
    [hasProgress, inProgressVideoIds, t]
  );

  const handleViewFaq = useCallback(() => {
    openDrawer();
  }, [openDrawer]);

  const handleContactSupport = useCallback(() => {
    openDrawer();
    void requestLiveSupport(tHelp('liveSupportDefaultMessage'));
  }, [openDrawer, requestLiveSupport, tHelp]);

  const showCatalogLoading = isLoading && !data;

  return (
    <div className="flex w-full min-w-0 max-w-full shrink-0 flex-col gap-5 pb-10">
      <header className="rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <InputField
              type="search"
              placeholder={t('searchPlaceholder')}
              value={q}
              onChange={onSearchChange}
              aria-label={t('searchPlaceholder')}
              parentClassName="w-full"
            />
          </div>
          <div className="relative z-20 w-full sm:w-[13.5rem] sm:shrink-0">
            <Select
              options={categoryOptions}
              value={selectedCategory}
              onChange={onCategoryChange}
              parentClassName="w-full"
              portalRootId
            />
          </div>
        </div>
      </header>

      <TrainingHubWelcomeBanner />

      {continueWatchingItem ? (
        <TrainingHubContinueWatchingBar
          item={continueWatchingItem.item}
          percent={continueWatchingItem.percent}
        />
      ) : null}

      <TrainingHubCategoryCards activeType={typeFilter} onSelect={selectType} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              {t('sections.continueLearning')}
            </h2>
            {continueItems.length > VIEW_ALL_THRESHOLD ? (
              <button
                type="button"
                onClick={() => setShowAllContinue((v) => !v)}
                className="cursor-pointer text-sm font-semibold text-dsp-hub-link hover:underline"
              >
                {showAllContinue ? t('actions.showLess') : t('actions.viewAll')}
              </button>
            ) : null}
          </div>
          {featuredContinue ? (
            <div className="flex flex-col gap-3">
              {continueList.map((item) => (
                <TrainingHubContinueCard
                  key={item.id}
                  item={item}
                  percent={progressPercent}
                  ctaLabel={itemCta(item)}
                  onContinue={() => launchSelfGuided(item.launchPath)}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('continueLearning.empty')}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              {t('sections.recentlyViewed')}
            </h2>
            {recent.length > VIEW_ALL_THRESHOLD ? (
              <button
                type="button"
                onClick={() => setShowAllRecent((v) => !v)}
                className="cursor-pointer text-sm font-semibold text-dsp-hub-link hover:underline"
              >
                {showAllRecent ? t('actions.showLess') : t('actions.viewAll')}
              </button>
            ) : null}
          </div>
          {recentVisible.length > 0 ? (
            <TrainingHubRecentList
              items={recentVisible}
              onSelfGuided={launchSelfGuided}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('recentlyViewed.empty')}
            </p>
          )}
        </section>
      </div>

      <section
        ref={catalogRef}
        className="rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            {t('sections.recent')}
          </h2>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('filters.type')}
          >
            {TYPE_FILTERS.map((value) => (
              <button
                key={value || 'all'}
                type="button"
                className={
                  typeFilter === value
                    ? 'cursor-pointer rounded-full bg-primarybtn px-3.5 py-1.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                    : 'cursor-pointer rounded-full border border-border bg-background px-3.5 py-1.5 text-sm font-medium text-foreground hover:border-dsp-hub-link/40 focus-visible:outline-2 focus-visible:outline-offset-2'
                }
                onClick={() => setTypeFilter(value)}
              >
                {value ? t(`filters.${value}`) : t('filters.all')}
              </button>
            ))}
          </div>
        </div>

        {showCatalogLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : isError && items.length === 0 ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground"
          >
            <span>{t('loadError.catalog')}</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="cursor-pointer text-sm font-semibold text-dsp-hub-link hover:underline"
            >
              {t('actions.retry')}
            </button>
          </div>
        ) : catalogItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {catalogItems.map((item) => (
              <TrainingHubUpdatedCard
                key={item.id}
                item={item}
                ctaLabel={itemCta(item)}
                onSelfGuided={
                  item.contentType === 'SELF_GUIDED'
                    ? () => launchSelfGuided(item.launchPath)
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-dsp-hub-accent-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-dsp-hub-panel text-lg font-semibold text-dsp-hub-link">
            ?
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">
              {t('support.title')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('support.bannerBody')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={handleViewFaq}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-dsp-hub-panel px-4 text-sm font-semibold text-foreground hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t('actions.viewFaq')}
          </button>
          <button
            type="button"
            onClick={handleContactSupport}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t('actions.contactSupport')}
          </button>
        </div>
      </section>
    </div>
  );
};

export default TrainingHubLanding;
