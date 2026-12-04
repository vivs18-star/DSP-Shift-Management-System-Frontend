export type AnnouncementPriority = 'NORMAL' | 'MEDIUM' | 'IMPORTANT';

export type AnnouncementTargetType = 'USER' | 'ROLE' | 'GROUP';

/** Preselected emoji set — no free-text reactions are allowed (mirrors API entity). */
export type AnnouncementReactionEmoji =
  | 'THUMBS_UP'
  | 'HEART'
  | 'CLAP'
  | 'LAUGH'
  | 'SAD'
  | 'SURPRISED';

export const ANNOUNCEMENT_REACTION_EMOJI_DISPLAY: Record<
  AnnouncementReactionEmoji,
  string
> = {
  THUMBS_UP: '👍',
  HEART: '❤️',
  CLAP: '👏',
  LAUGH: '😂',
  SAD: '😢',
  SURPRISED: '😮'
};

/** Meet / Zoom-style picker set shown on DSP announcement cards. */
export const ANNOUNCEMENT_MEET_REACTION_EMOJIS: AnnouncementReactionEmoji[] = [
  'THUMBS_UP',
  'CLAP',
  'HEART',
  'LAUGH',
  'SURPRISED'
];

export const ANNOUNCEMENT_REACTION_EMOJI_OPTIONS: AnnouncementReactionEmoji[] =
  ['THUMBS_UP', 'HEART', 'CLAP', 'LAUGH', 'SAD', 'SURPRISED'];

export interface AnnouncementCreatorDTO {
  id: string;
  firstName: string;
  lastName: string;
}

export interface AnnouncementTargetDTO {
  id: string;
  announcementId: string;
  targetType: AnnouncementTargetType;
  targetId: string;
  createdAt: string;
}

interface AnnouncementBaseDTO {
  id: string;
  orgId: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  targetAllUsers: boolean;
  requireAcknowledgement?: boolean;
  imageFileId?: string | null;
  /** Presigned S3 or disk URL — resolved server-side for authorized viewers. */
  imageUrl?: string | null;
  expiresAt?: string | null;
  createdBy: string | null;
  creator?: AnnouncementCreatorDTO | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Row shape returned by `GET /announcements` (admin list). */
export interface AnnouncementAdminListItemDTO extends AnnouncementBaseDTO {
  reactionCount: number;
  commentCount: number;
}

export interface AnnouncementReactionBreakdownDTO {
  emoji: AnnouncementReactionEmoji;
  count: number;
}

/** Shape returned by `GET /announcements/:id` (admin detail). */
export interface AnnouncementDetailDTO extends AnnouncementBaseDTO {
  targets: AnnouncementTargetDTO[];
  reactionBreakdown: AnnouncementReactionBreakdownDTO[];
  commentCount: number;
  targetedCount: number;
  openedCount: number;
  pendingCount: number;
}

/** Row shape returned by `GET /announcements/me` (DSP/end-user feed). */
export interface AnnouncementMyDTO {
  id: string;
  orgId: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  targetAllUsers: boolean;
  imageFileId?: string | null;
  /** Presigned S3 or disk URL — resolved server-side for authorized viewers. */
  imageUrl?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  myReaction: AnnouncementReactionEmoji | null;
  openedAt: string | null;
  acknowledgedAt?: string | null;
  requireAcknowledgement?: boolean;
  /** Aggregate reaction counts for feed cards — no reactor identities. */
  reactionBreakdown?: AnnouncementReactionBreakdownDTO[];
  /** Admin comment count for the feed card badge. */
  commentCount?: number;
}

export interface AnnouncementViewerUserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  openedAt?: string | null;
  acknowledgedAt?: string | null;
}

export interface AnnouncementViewerListsDTO {
  requireAcknowledgement?: boolean;
  opened: AnnouncementViewerUserDTO[];
  pending: AnnouncementViewerUserDTO[];
}

/** Row shape returned by `GET /announcements/me/pending-acknowledgements`. */
export interface AnnouncementPendingAcknowledgementDTO {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  imageFileId?: string | null;
  imageUrl?: string | null;
  createdAt: string;
}

export interface AnnouncementReactorDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  reactedAt: string;
}

export interface AnnouncementReactionGroupDTO {
  emoji: AnnouncementReactionEmoji;
  count: number;
  users: AnnouncementReactorDTO[];
}

export interface AnnouncementReactionListsDTO {
  groups: AnnouncementReactionGroupDTO[];
}

export type AnnouncementEngagementBucket =
  | AnnouncementReactionEmoji
  | 'NO_RESPONSE'
  | 'NOT_OPENED';

export interface AnnouncementReactionEngagementDTO {
  emoji: AnnouncementReactionEmoji;
  count: number;
  users: AnnouncementViewerUserDTO[];
}

export interface AnnouncementEngagementDTO {
  announcementId: string;
  targetedCount: number;
  notOpened: AnnouncementViewerUserDTO[];
  noResponse: AnnouncementViewerUserDTO[];
  reactions: AnnouncementReactionEngagementDTO[];
}

export interface AnnouncementDashboardSummaryItemDTO {
  id: string;
  title: string;
  priority: AnnouncementPriority;
  createdAt: string;
  expiresAt?: string | null;
  targetedCount: number;
  notOpenedCount: number;
  noResponseCount: number;
  reactionBreakdown: AnnouncementReactionBreakdownDTO[];
}

export interface AnnouncementDashboardSummaryResponse {
  rows: AnnouncementDashboardSummaryItemDTO[];
}

export interface AnnouncementCommentDTO {
  id: string;
  announcementId: string;
  /** Present for admins only. End-user comment lists omit author identity. */
  authorId?: string | null;
  author?: AnnouncementCreatorDTO | null;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementListParams {
  page?: number;
  limit?: number;
  search?: string;
  priority?: AnnouncementPriority;
}

export interface AnnouncementListResponse {
  rows: AnnouncementAdminListItemDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface CreateAnnouncementPayload {
  title: string;
  body: string;
  priority?: AnnouncementPriority;
  /** When true, targeted DSPs must explicitly acknowledge before dismissal. */
  requireAcknowledgement?: boolean;
  /** Org-wide broadcast. When true, userIds/roleIds/groupIds are ignored. */
  targetAllUsers?: boolean;
  /** Optional SYSTEM file id for carousel/hero image. */
  imageFileId?: string | null;
  /** Optional ISO expiration; DSP feed hides after this time. */
  expiresAt?: string | null;
  userIds?: string[];
  roleIds?: string[];
  groupIds?: string[];
  /** Optional calendar event created with the same audience. */
  linkedEvent?: {
    title: string;
    description?: string;
    startsAt: string;
    endsAt: string;
    isAllDay?: boolean;
    location?: string;
    reminder1Minutes?: number | null;
    reminder2Minutes?: number | null;
  };
}

export type UpdateAnnouncementPayload = Partial<
  Omit<CreateAnnouncementPayload, 'linkedEvent'>
>;
