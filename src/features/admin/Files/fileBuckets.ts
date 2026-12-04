import type {
  FileRecordBucketDTO,
  ListFilesAdminParams
} from '@api/types/file.dto';

/** Keep the filename search only when the hit was a file, so a record-name search shows every file in the bucket. */
export function keepFileSearchOnOpen(matchedBy?: string | null): boolean {
  return matchedBy === 'file' || matchedBy === 'both';
}

export function fileScopeFromRecord(
  record: Pick<
    FileRecordBucketDTO,
    'relatedEntityType' | 'relatedEntityId' | 'systemRecordName'
  > | null
): Pick<
  ListFilesAdminParams,
  'relatedEntityType' | 'relatedEntityId' | 'systemRecordName'
> {
  if (!record) return {};
  return {
    relatedEntityType: record.relatedEntityType,
    relatedEntityId: record.relatedEntityId,
    ...(record.relatedEntityType === 'SYSTEM'
      ? { systemRecordName: record.systemRecordName ?? '' }
      : {})
  };
}
