import {
  LLM_USAGE_RECORDS_PAGE_SIZE,
  type DailyAreaPoint,
  type DailyStatusPoint,
  type LlmUsageFilters,
  type LlmUsageQueryParams
} from '../types';

type DailyPoint = DailyAreaPoint | DailyStatusPoint;

type DailySeriesResult = {
  categories: string[];
  series: { name: string; data: number[] }[];
};

type DailyMetricKey<T extends DailyPoint> = T extends DailyAreaPoint
  ? 'totalTokens'
  : T extends DailyStatusPoint
    ? 'calls'
    : never;

const seriesKeyFor = (point: DailyPoint): string =>
  'featureArea' in point ? point.featureArea : point.status;

const readDailyMetric = <T extends DailyPoint>(
  point: T,
  valueKey: DailyMetricKey<T>
): number =>
  valueKey === 'totalTokens'
    ? (point as DailyAreaPoint).totalTokens
    : (point as DailyStatusPoint).calls;

export const toDailySeries = <T extends DailyPoint>(
  points: T[],
  valueKey: DailyMetricKey<T>
): DailySeriesResult => {
  const categories = [...new Set(points.map((p) => p.day))].sort();
  const seriesNames = [...new Set(points.map(seriesKeyFor))].sort();

  const valueByDayAndSeries = new Map<string, number>();
  for (const point of points) {
    const key = `${point.day}\0${seriesKeyFor(point)}`;
    valueByDayAndSeries.set(key, readDailyMetric(point, valueKey));
  }

  const series = seriesNames.map((name) => ({
    name,
    data: categories.map(
      (day) => valueByDayAndSeries.get(`${day}\0${name}`) ?? 0
    )
  }));

  return { categories, series };
};

const appendArrayParam = (
  params: LlmUsageQueryParams,
  key: string,
  values: string[]
): void => {
  if (values.length) {
    params[key] = values;
  }
};

export const buildQueryParams = (
  filters: LlmUsageFilters,
  page?: number
): LlmUsageQueryParams => {
  const params: LlmUsageQueryParams = {
    startDate: filters.startDate,
    endDate: filters.endDate
  };

  appendArrayParam(params, 'featureArea', filters.featureArea);
  appendArrayParam(params, 'feature', filters.feature);
  appendArrayParam(params, 'model', filters.model);
  appendArrayParam(params, 'status', filters.status);
  appendArrayParam(params, 'userId', filters.userId);

  if (page !== undefined) {
    params.page = page;
    params.limit = LLM_USAGE_RECORDS_PAGE_SIZE;
  }

  return params;
};
