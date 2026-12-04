import type { ClientChecklistJobDTO } from '@api/types/clientChecklistSuggestion.dto';

type JobProgress = Pick<
  ClientChecklistJobDTO,
  'status' | 'processedPages' | 'totalPages'
>;

/** `clients:checklistGenerator.jobStatus.*` key for a job's current stage. */
export function checklistJobStatusKey(job: JobProgress): string {
  if (job.status === 'extracting' && job.totalPages > 0) {
    return 'checklistGenerator.jobStatus.extractingPages';
  }
  return `checklistGenerator.jobStatus.${job.status}`;
}

/** OCR page progress (0–100), or null when the stage has no page count. */
export function checklistJobProgressPercent(job: JobProgress): number | null {
  if (job.status !== 'extracting' || job.totalPages <= 0) return null;
  const percent = Math.round((job.processedPages / job.totalPages) * 100);
  return Math.max(0, Math.min(100, percent));
}
