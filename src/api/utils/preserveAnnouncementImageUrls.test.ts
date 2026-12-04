import { describe, expect, it } from 'vitest';

import {
  preserveAnnouncementImageUrls,
  presignedUrlStillValid
} from './preserveAnnouncementImageUrls';

const SIGNED_AT = Date.UTC(2026, 9, 28, 10, 0, 0);

function signedUrl(signature: string, expiresSeconds = 900): string {
  const params = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Date': '20261028T100000Z',
    'X-Amz-Expires': String(expiresSeconds),
    'X-Amz-Signature': signature
  });
  return `https://cdn.example/announcements/hero.jpg?${params.toString()}`;
}

describe('preserveAnnouncementImageUrls', () => {
  const now = SIGNED_AT + 5 * 60 * 1000;

  it('keeps the image URL already shown when a reaction refetch signs a new link', () => {
    const previousUrl = signedUrl('old-signature');
    const nextUrl = signedUrl('new-signature');
    const [row] = preserveAnnouncementImageUrls(
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-1',
          imageUrl: previousUrl,
          myReaction: null,
          reactionBreakdown: []
        }
      ],
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-1',
          imageUrl: nextUrl,
          myReaction: 'HEART',
          reactionBreakdown: [{ emoji: 'HEART', count: 1 }]
        }
      ],
      now
    ) as Array<{
      imageUrl: string;
      myReaction: string;
      reactionBreakdown: Array<{ emoji: string; count: number }>;
    }>;

    expect(row.imageUrl).toBe(previousUrl);
    expect(row.myReaction).toBe('HEART');
    expect(row.reactionBreakdown).toEqual([{ emoji: 'HEART', count: 1 }]);
  });

  it('uses the new URL when the announcement image file changed', () => {
    const nextUrl = signedUrl('replacement');
    const [row] = preserveAnnouncementImageUrls(
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-1',
          imageUrl: signedUrl('old-signature')
        }
      ],
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-2',
          imageUrl: nextUrl
        }
      ],
      now
    ) as Array<{ imageUrl: string }>;

    expect(row.imageUrl).toBe(nextUrl);
  });

  it('uses the new URL when the previous signature is about to expire', () => {
    const nextUrl = signedUrl('fresh-signature');
    const [row] = preserveAnnouncementImageUrls(
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-1',
          imageUrl: signedUrl('old-signature', 900)
        }
      ],
      [
        {
          id: 'announcement-1',
          imageFileId: 'file-1',
          imageUrl: nextUrl
        }
      ],
      SIGNED_AT + 890 * 1000
    ) as Array<{ imageUrl: string }>;

    expect(row.imageUrl).toBe(nextUrl);
    expect(
      presignedUrlStillValid(
        signedUrl('old-signature', 900),
        SIGNED_AT + 890 * 1000
      )
    ).toBe(false);
  });

  it('leaves a stable disk URL alone when the server returns the same path', () => {
    const diskUrl = 'https://api.example/uploads/org/hero.jpg';
    const [row] = preserveAnnouncementImageUrls(
      [{ id: 'announcement-1', imageFileId: 'file-1', imageUrl: diskUrl }],
      [{ id: 'announcement-1', imageFileId: 'file-1', imageUrl: diskUrl }],
      now
    ) as Array<{ imageUrl: string }>;

    expect(row.imageUrl).toBe(diskUrl);
  });

  it('keeps a newly added announcement on its own URL', () => {
    const nextUrl = signedUrl('brand-new');
    const rows = preserveAnnouncementImageUrls(
      [],
      [{ id: 'announcement-2', imageFileId: 'file-9', imageUrl: nextUrl }],
      now
    ) as Array<{ imageUrl: string }>;

    expect(rows[0].imageUrl).toBe(nextUrl);
  });
});
