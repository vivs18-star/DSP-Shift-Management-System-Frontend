import { chartPalette } from './adaptBlocks';

/**
 * Resolved hex colors for Highcharts SVG segments (CSS vars are unreliable in pie charts).
 * Light/dark both read well on the warm card background.
 */
export const CHART_SEGMENT_HEX = {
  completed: '#7fb77e',
  inProgress: '#f2a65a',
  pending: '#e8784a',
  scheduled: '#ffb088',
  cancelled: '#d4536f',
  critical: '#d4536f',
  review: '#4da3ff',
  neutral: '#c4a484',
  primary: '#ff9966'
} as const;

/** Exact status keys from API chart_data labels (before humanization). */
const EXACT_STATUS_COLORS: Record<string, string> = {
  completed: CHART_SEGMENT_HEX.completed,
  complete: CHART_SEGMENT_HEX.completed,
  running: CHART_SEGMENT_HEX.inProgress,
  in_progress: CHART_SEGMENT_HEX.inProgress,
  pending_clockin: CHART_SEGMENT_HEX.pending,
  pending_clock_in: CHART_SEGMENT_HEX.pending,
  pending: CHART_SEGMENT_HEX.pending,
  acknowledged: CHART_SEGMENT_HEX.review,
  in_review: CHART_SEGMENT_HEX.review,
  scheduled: CHART_SEGMENT_HEX.scheduled,
  open: CHART_SEGMENT_HEX.primary,
  cancelled: CHART_SEGMENT_HEX.cancelled,
  canceled: CHART_SEGMENT_HEX.cancelled,
  critical: CHART_SEGMENT_HEX.critical,
  escalated: CHART_SEGMENT_HEX.critical,
  incomplete: CHART_SEGMENT_HEX.pending,
  backlog: CHART_SEGMENT_HEX.pending
};

/** Semantic fallback rules — most specific patterns first. */
const DONUT_COLOR_RULES: Array<{ pattern: RegExp; color: string }> = [
  { pattern: /incomplete|backlog|missing|unsigned/i, color: CHART_SEGMENT_HEX.pending },
  { pattern: /\bcompleted\b|\bcomplete\b/i, color: CHART_SEGMENT_HEX.completed },
  {
    pattern: /\brunning\b|in[\s_-]?progress|\bin[\s_-]?progress\b/i,
    color: CHART_SEGMENT_HEX.inProgress
  },
  { pattern: /pending|clock[\s_-]?in|acknowledged/i, color: CHART_SEGMENT_HEX.pending },
  { pattern: /\bscheduled\b|\bopen\b/i, color: CHART_SEGMENT_HEX.scheduled },
  { pattern: /cancel|fail|critical|escalat/i, color: CHART_SEGMENT_HEX.cancelled },
  { pattern: /\breview\b|\bdraft\b/i, color: CHART_SEGMENT_HEX.review },
  { pattern: /virtual|clinic|insurance|carrier/i, color: CHART_SEGMENT_HEX.neutral }
];

const normalizeLabelKey = (label: string): string =>
  label.trim().toLowerCase().replace(/[\s-]+/g, '_');

export const resolveDonutSegmentColor = (label: string, index: number): string => {
  const key = normalizeLabelKey(label);

  const exact = EXACT_STATUS_COLORS[key];
  if (exact) return exact;

  for (const rule of DONUT_COLOR_RULES) {
    if (rule.pattern.test(key) || rule.pattern.test(label)) return rule.color;
  }

  const palette = chartPalette.map((color) =>
    color.startsWith('var(') ? CHART_SEGMENT_HEX.neutral : color
  );
  return palette[index % palette.length] ?? CHART_SEGMENT_HEX.neutral;
};

/** Zero-value legend entries use muted color. */
export const resolveDonutLegendColor = (
  label: string,
  value: number,
  index: number
): string => {
  if (Math.abs(value) <= 0) return '#9a8578';
  return resolveDonutSegmentColor(label, index);
};
