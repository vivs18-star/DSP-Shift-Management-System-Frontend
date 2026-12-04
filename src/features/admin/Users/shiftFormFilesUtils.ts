import type { FileListRowDTO } from '@api/files';

export const SHIFT_FORM_BATCH_TAG_PREFIX = 'shift-form-batch-';

export type ShiftFormSource = 'uploaded' | 'email';

export type ShiftFormBatchGroup = {
  batchId: string;
  source: ShiftFormSource;
  files: FileListRowDTO[];
  createdAt: string;
  clientLabel?: string;
};

function extractBatchId(tags: string[] | undefined): string | null {
  const batchTag = (tags ?? []).find((tag) =>
    tag.startsWith(SHIFT_FORM_BATCH_TAG_PREFIX)
  );
  if (!batchTag) return null;
  return batchTag.slice(SHIFT_FORM_BATCH_TAG_PREFIX.length);
}

function resolveShiftFormSource(tags: string[] | undefined): ShiftFormSource {
  return (tags ?? []).includes('email') ? 'email' : 'uploaded';
}

function resolveClientLabelFromFilename(filename: string): string | undefined {
  const match = filename.match(/^shift-form-(.+)\.pdf$/i);
  if (!match?.[1]) return undefined;
  return match[1].replace(/-/g, ' ').trim() || undefined;
}

export function groupShiftFormFilesByBatch(
  files: FileListRowDTO[]
): ShiftFormBatchGroup[] {
  const groups = new Map<string, ShiftFormBatchGroup>();

  for (const file of files) {
    const batchId =
      extractBatchId(file.tags) ?? `legacy-${file.id}`;
    const source = resolveShiftFormSource(file.tags);
    const existing = groups.get(batchId);

    if (existing) {
      existing.files.push(file);
      if (file.createdAt < existing.createdAt) {
        existing.createdAt = file.createdAt;
      }
      continue;
    }

    groups.set(batchId, {
      batchId,
      source,
      files: [file],
      createdAt: file.createdAt,
      clientLabel: resolveClientLabelFromFilename(file.originalFilename)
    });
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      files: [...group.files].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    }))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}
