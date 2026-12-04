import { showToast } from '@/helper';

type CreateScheduleResponseData = {
  materializedCount?: number;
  occurrenceCount?: number;
  skippedDates?: string[];
  warnings?: string[];
};

export function showCreateScheduleFeedback(
  createData: CreateScheduleResponseData | null | undefined
): void {
  if (!createData || Array.isArray(createData)) return;

  const materializedCount =
    typeof createData.materializedCount === 'number'
      ? createData.materializedCount
      : 0;
  const skippedDates = Array.isArray(createData.skippedDates)
    ? createData.skippedDates
    : [];
  const warnings = Array.isArray(createData.warnings)
    ? createData.warnings
    : [];

  if (materializedCount > 0) {
    showToast(
      `Schedule created with ${materializedCount} shift${materializedCount === 1 ? '' : 's'}.`,
      'SUCCESS'
    );
  } else if (warnings.length) {
    showToast(warnings[0], 'ERROR');
  } else {
    showToast(
      'Schedule saved, but no shifts were generated. Check recurrence dates and DSP availability.',
      'ERROR'
    );
  }

  if (warnings.length > 1) {
    for (const warning of warnings.slice(1)) {
      showToast(warning, 'ERROR');
    }
  }

  if (skippedDates.length > 0) {
    showToast(
      `Shifts were not created on excluded dates: ${skippedDates.join(', ')}`,
      'INFO'
    );
  }
}
