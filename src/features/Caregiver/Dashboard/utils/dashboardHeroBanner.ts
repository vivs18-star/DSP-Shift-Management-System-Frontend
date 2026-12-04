const HERO_BANNER_IMAGES = [
  '/images/dsp-dashboard-hero-banner.png',
  '/images/dsp-dashboard-hero-banner-01.png',
  '/images/dsp-dashboard-hero-banner-02.png',
  '/images/dsp-dashboard-hero-banner-03.png'
] as const;

const HERO_BANNER_COUNT = HERO_BANNER_IMAGES.length;

const HERO_BANNER_LOGIN_TOKEN_KEY = 'dsp_dashboard_hero_login_token';
const HERO_BANNER_INDEX_KEY = 'dsp_dashboard_hero_index';

function resolveHeroIndex(sessionToken: string | undefined): number {
  if (typeof window === 'undefined' || !sessionToken) {
    return 0;
  }

  try {
    const lastToken = sessionStorage.getItem(HERO_BANNER_LOGIN_TOKEN_KEY);
    const storedIndex = localStorage.getItem(HERO_BANNER_INDEX_KEY);

    if (lastToken === sessionToken) {
      return Number(storedIndex ?? 0) % HERO_BANNER_COUNT;
    }

    const nextIndex =
      storedIndex === null ? 0 : (Number(storedIndex) + 1) % HERO_BANNER_COUNT;

    localStorage.setItem(HERO_BANNER_INDEX_KEY, String(nextIndex));
    sessionStorage.setItem(HERO_BANNER_LOGIN_TOKEN_KEY, sessionToken);

    return nextIndex;
  } catch {
    return 0;
  }
}

/**
 * Picks the hero banner for the current auth session in either theme.
 * Advances to the next image once per login.
 */
export function resolveDspDashboardHeroBanner(
  sessionToken: string | undefined
): string {
  const index = resolveHeroIndex(sessionToken);
  return HERO_BANNER_IMAGES[index] ?? HERO_BANNER_IMAGES[0];
}
