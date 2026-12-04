import { isAxiosError } from 'axios';

import i18n from '@/i18n';

type ApiErrorBody = { message?: string };

/**
 * Allowed chat attachment MIME types.
 * Keep in sync with `ChatThreadService.uploadAttachment`
 * (`RiverGrandAPI/src/modules/chat/services/chat-thread.service.ts`).
 *
 * Extensions covered: .jpg .jpeg .png .gif .webp .pdf .doc .docx .xls .xlsx
 * .csv .ppt .pptx .txt
 *
 * `image/svg+xml` is intentionally omitted (SVG in `<img>` can carry script/XSS).
 */
export const CHAT_ATTACHMENT_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
] as const;

export const CHAT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

/** `accept` for `<input type="file">` — MIME list plus common extensions for clearer OS pickers. */
export const CHAT_ATTACHMENT_ACCEPT_ATTR = [
  ...CHAT_ATTACHMENT_ALLOWED_MIMES,
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.ppt',
  '.pptx',
  '.txt'
].join(',');

const ALLOWED_SET = new Set<string>(CHAT_ATTACHMENT_ALLOWED_MIMES);

/** When `File.type` is missing or generic, infer from extension (browser/OS quirk). */
const EXTENSION_TO_CANONICAL_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

function effectiveMimeForValidation(file: File): string {
  const raw = (file.type || '').trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    return raw;
  }
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!ext) return raw;
  return EXTENSION_TO_CANONICAL_MIME[ext] ?? raw;
}

export function validateChatAttachmentFile(file: File):
  | {
      ok: true;
    }
  | { ok: false; message: string } {
  if (file.size > CHAT_ATTACHMENT_MAX_BYTES) {
    return {
      ok: false,
      message: i18n.t('attachments.fileTooLarge', { ns: 'actionCenter' })
    };
  }
  const mime = effectiveMimeForValidation(file);
  if (!mime || !ALLOWED_SET.has(mime)) {
    return {
      ok: false,
      message: i18n.t('attachments.fileTypeNotAllowed', { ns: 'actionCenter' })
    };
  }
  return { ok: true };
}

export function parseChatSendErrorMessage(
  error: unknown,
  fallback = i18n.t('attachments.failedToSend', { ns: 'actionCenter' })
): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return fallback;
}
