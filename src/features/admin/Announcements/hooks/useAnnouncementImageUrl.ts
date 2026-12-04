/**
 * Returns the server-resolved announcement hero image URL from list/detail APIs.
 * No client-side fetch — the API attaches `imageUrl` after audience/auth checks.
 */
export function useAnnouncementImageUrl(
  imageUrl: string | null | undefined,
  hasImage: boolean
): { url: string | null; isLoading: boolean } {
  return {
    url: hasImage && imageUrl ? imageUrl : null,
    isLoading: false
  };
}
