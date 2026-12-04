/**
 * Errors thrown when a lazily loaded route chunk can no longer be fetched,
 * typically because a deploy replaced the hashed asset the open tab expects.
 *
 * `Unable to preload CSS for …` is what Vite's preload helper throws when a
 * route's stylesheet is gone after a deploy (#1071). The lazy route then
 * rejects with that error instead of "Failed to fetch dynamically imported
 * module", so it has to count as a stale-chunk error too; otherwise the route
 * boundary shows "Something went wrong" instead of reloading onto the new build.
 */
export const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Loading chunk [\d]+ failed|Loading CSS chunk [\d]+ failed|ChunkLoadError|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS for/i;

export function isChunkLoadError(reason: unknown): boolean {
  const message =
    reason instanceof Error
      ? `${reason.name}: ${reason.message}`
      : String(reason ?? '');
  return CHUNK_ERROR_PATTERN.test(message);
}
