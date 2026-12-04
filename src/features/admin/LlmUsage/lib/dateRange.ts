const UTC_YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Matches API `resolveRange`: endDate is inclusive, window is end-exclusive. */
export const utcRangeDayCount = (startYmd: string, endYmd: string): number => {
  const parse = (ymd: string): number | null => {
    const match = UTC_YMD.exec(ymd);
    if (!match) return null;
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  };
  const start = parse(startYmd);
  const end = parse(endYmd);
  if (start == null || end == null) return 0;
  const endExclusive = end + DAY_MS;
  if (endExclusive < start) return 0;
  return Math.round((endExclusive - start) / DAY_MS);
};

export const LLM_USAGE_MAX_RANGE_DAYS = 92;

/** Latest selectable calendar day for UTC range filters (today in UTC). */
export const utcTodayPickerDate = (): Date => {
  const now = new Date();
  return new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
};
