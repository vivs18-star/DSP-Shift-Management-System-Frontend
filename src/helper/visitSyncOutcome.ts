import type { NewShiftSchemaType, VisitSyncRejection } from '@/types/index';

/**
 * Per-row result of the bulk upsert. The API has always sent `outcome`, but the
 * device never read it, so a row the server refused was treated as a success:
 * an existing visit got stamped `synced: 1` with the status the *device* asked
 * for, silently discarding the documentation the server rejected.
 */
export type BulkSyncOutcome = 'saved' | 'rejected' | 'failed';

export type BulkServerVisitResult = {
  outcome?: BulkSyncOutcome;
  id: string | null;
  tempId?: number | null;
  clientVisitId?: string | null;
  status?: string;
  queuePosition?: number | null;
  reason?: string | null;
  httpStatus?: number | null;
  code?: string | null;
  /** Set when the row was saved but follow-up work still needs attention. */
  warning?: string | null;
};

/**
 * Treat a response with no `outcome` as `saved` when it carries an id, which is
 * how every row behaved before this field was read. Keeps a device on a newer
 * build working against an older API.
 */
export function resolveOutcome(
  serverItem: BulkServerVisitResult
): BulkSyncOutcome {
  if (serverItem.outcome) return serverItem.outcome;
  return serverItem.id ? 'saved' : 'failed';
}

/** Device-local record of a refusal, shown to the caregiver verbatim. */
export function buildSyncRejection(
  serverItem: BulkServerVisitResult,
  now: Date = new Date()
): VisitSyncRejection {
  return {
    reason: serverItem.reason?.trim() || 'The server rejected this shift.',
    code: serverItem.code ?? null,
    httpStatus: serverItem.httpStatus ?? null,
    rejectedAt: now.toISOString()
  };
}

const CLIENT_VISIT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The API only dedupes (and only accepts) a real UUID here. */
export function isValidClientVisitId(value: unknown): value is string {
  return typeof value === 'string' && CLIENT_VISIT_ID_RE.test(value.trim());
}

/**
 * Give a row a stable `clientVisitId` before it is uploaded. A row that already
 * has a valid one keeps it unchanged, which is what lets the server recognise a
 * retry as the same visit. Rows saved before the id existed (or carrying a
 * value the API would refuse) get one minted; the caller must persist it so
 * every later attempt sends the same value.
 */
export function withStableClientVisitId(
  item: NewShiftSchemaType,
  mint: () => string = () => crypto.randomUUID()
): { item: NewShiftSchemaType; minted: boolean } {
  if (isValidClientVisitId(item.clientVisitId)) {
    const trimmed = item.clientVisitId.trim();
    if (trimmed === item.clientVisitId) return { item, minted: false };
    return { item: { ...item, clientVisitId: trimmed }, minted: true };
  }
  return { item: { ...item, clientVisitId: mint() }, minted: true };
}

/**
 * Match a bulk-upsert result to the local row it answers: by clientVisitId,
 * then tempId, then server id — never by array index alone, which breaks when
 * the API returns a partial or reordered list. Matched indexes are recorded in
 * `usedIndexes` so one local row never absorbs two results.
 */
export function findLocalVisitForServerResult(
  unsynced: NewShiftSchemaType[],
  serverItem: BulkServerVisitResult,
  usedIndexes: Set<number>
): NewShiftSchemaType | undefined {
  const take = (index: number) => {
    usedIndexes.add(index);
    return unsynced[index];
  };

  if (isValidClientVisitId(serverItem.clientVisitId)) {
    const key = serverItem.clientVisitId.trim().toLowerCase();
    const byClientId = unsynced.findIndex(
      (item, index) =>
        !usedIndexes.has(index) &&
        typeof item.clientVisitId === 'string' &&
        item.clientVisitId.trim().toLowerCase() === key
    );
    if (byClientId >= 0) return take(byClientId);
  }

  if (serverItem.tempId != null) {
    const tempKey = Number(serverItem.tempId);
    const byTemp = unsynced.findIndex((item, index) => {
      if (usedIndexes.has(index)) return false;
      const localTemp = item.tempId ?? item.id;
      return localTemp != null && Number(localTemp) === tempKey;
    });
    if (byTemp >= 0) return take(byTemp);
  }

  if (serverItem.id) {
    const byId = unsynced.findIndex(
      (item, index) =>
        !usedIndexes.has(index) &&
        item.id != null &&
        String(item.id) === String(serverItem.id)
    );
    if (byId >= 0) return take(byId);
  }

  return undefined;
}

/**
 * A row the device still intends to upload. A server-rejected shift stays
 * `synced: 0` so the download merge keeps protecting its documentation, but it
 * will never upload again, so retrying it or blocking logout on it would both
 * loop forever.
 */
export function isAwaitingSync(item: NewShiftSchemaType): boolean {
  return item.synced === 0 && !item.syncRejection;
}
