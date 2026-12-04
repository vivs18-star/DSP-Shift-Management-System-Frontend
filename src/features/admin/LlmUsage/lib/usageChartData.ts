type ChartSeries = { name: string; data: number[] };

/** True when the chart has categories, series, and at least one non-zero point. */
export const hasUsageChartData = (
  categories: string[],
  series: ChartSeries[]
): boolean => {
  if (categories.length === 0 || series.length === 0) {
    return false;
  }

  return series.some((entry) =>
    entry.data.some((value) => value !== 0 && !Number.isNaN(value))
  );
};
