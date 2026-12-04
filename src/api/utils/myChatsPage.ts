import type {
  ChatParticipantResponse,
  ChatThreadResponse,
  MyChatsListMeta,
  MyChatsPageResponse
} from '@/api/chat';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toCount = (value: unknown, fallback: number): number => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

function normalizeParticipant(raw: unknown): ChatParticipantResponse | null {
  if (!isRecord(raw)) return null;
  const user = isRecord(raw.user) ? raw.user : null;
  const userId =
    typeof raw.userId === 'string'
      ? raw.userId
      : typeof user?.id === 'string'
        ? user.id
        : '';
  if (!userId) return null;
  return {
    ...(raw as unknown as ChatParticipantResponse),
    userId,
    user: user
      ? {
          ...(user as unknown as NonNullable<ChatParticipantResponse['user']>),
          id: typeof user.id === 'string' ? user.id : userId,
          firstName: typeof user.firstName === 'string' ? user.firstName : '',
          lastName: typeof user.lastName === 'string' ? user.lastName : ''
        }
      : null
  };
}

function normalizeThread(raw: unknown): ChatThreadResponse | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  const participants = Array.isArray(raw.participants)
    ? raw.participants
        .map(normalizeParticipant)
        .filter((p): p is ChatParticipantResponse => p !== null)
    : [];
  return {
    ...(raw as unknown as ChatThreadResponse),
    id: raw.id,
    participants
  };
}

/**
 * Shapes a `GET /chat` payload into rows the inbox can render (#1101). The
 * `/dsp/chat` screen indexes into `items`, every row's `id` and its
 * `participants` array during render, so a missing or mistyped field (an
 * object instead of an array, a null row, `participants: null`) used to throw
 * and leave the page blank. Bad rows are dropped instead.
 */
export function normalizeMyChatsPage(
  bundle: unknown,
  limit: number
): MyChatsPageResponse {
  const source = isRecord(bundle) ? bundle : {};
  const items = Array.isArray(source.items)
    ? source.items
        .map(normalizeThread)
        .filter((t): t is ChatThreadResponse => t !== null)
    : [];
  const rawMeta = isRecord(source.meta) ? source.meta : null;
  const meta: MyChatsListMeta = rawMeta
    ? {
        total: toCount(rawMeta.total, items.length),
        page: toCount(rawMeta.page, 1) || 1,
        limit: toCount(rawMeta.limit, limit) || limit,
        totalPages: toCount(rawMeta.totalPages, 1) || 1
      }
    : { total: items.length, page: 1, limit, totalPages: 1 };
  return { items, meta };
}
