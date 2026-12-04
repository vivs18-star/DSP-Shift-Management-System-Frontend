import moment from 'moment-timezone';

import { getPreferredTimezone } from '@/helper/preferredTimezone';

export function uploadDateRangeFromPreset(preset: string): {
  uploadDateFrom?: string;
  uploadDateTo?: string;
} {
  if (!preset) return {};
  const now = moment().tz(getPreferredTimezone());
  const start = (unit: moment.unitOfTime.StartOf) => now.clone().startOf(unit);
  const end = (unit: moment.unitOfTime.StartOf) => now.clone().endOf(unit);

  switch (preset) {
    case 'today':
      return {
        uploadDateFrom: start('day').toISOString(),
        uploadDateTo: end('day').toISOString()
      };
    case 'week':
      return {
        uploadDateFrom: start('week').toISOString(),
        uploadDateTo: end('week').toISOString()
      };
    case 'month':
      return {
        uploadDateFrom: start('month').toISOString(),
        uploadDateTo: end('month').toISOString()
      };
    case 'quarter': {
      const quarterStartMonth = Math.floor(now.month() / 3) * 3;
      return {
        uploadDateFrom: now
          .clone()
          .month(quarterStartMonth)
          .startOf('month')
          .toISOString(),
        uploadDateTo: now
          .clone()
          .month(quarterStartMonth + 2)
          .endOf('month')
          .toISOString()
      };
    }
    case 'year':
      return {
        uploadDateFrom: start('year').toISOString(),
        uploadDateTo: end('year').toISOString()
      };
    default:
      return {};
  }
}
