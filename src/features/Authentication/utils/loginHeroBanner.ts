import loginHeroLight02 from '@/assets/images/auth/authLightImage-02.png';
import loginHeroLight03 from '@/assets/images/auth/authLightImage-03.png';
import loginHeroLight01 from '@/assets/images/auth/authLightImage.png';
import loginHeroDark02 from '@/assets/images/auth/authLightImageDark-02.png';
import loginHeroDark03 from '@/assets/images/auth/authLightImageDark-03.png';
import loginHeroDark01 from '@/assets/images/auth/authLightImageDark.png';

export type LoginHeroSlide = {
  light: string;
  dark: string;
};

const LOGIN_HERO_SLIDES: readonly LoginHeroSlide[] = [
  { light: loginHeroLight01, dark: loginHeroDark01 },
  { light: loginHeroLight02, dark: loginHeroDark02 },
  { light: loginHeroLight03, dark: loginHeroDark03 }
];

const LOGIN_HERO_COUNT = LOGIN_HERO_SLIDES.length;
const LOGIN_HERO_VISIT_KEY = 'auth_login_hero_visit';
const LOGIN_HERO_INDEX_KEY = 'auth_login_hero_index';

function resolveLoginHeroIndex(): number {
  if (typeof window === 'undefined') {
    return 0;
  }

  try {
    const visitToken = sessionStorage.getItem(LOGIN_HERO_VISIT_KEY);
    const storedIndex = localStorage.getItem(LOGIN_HERO_INDEX_KEY);

    if (visitToken) {
      return Number(storedIndex ?? 0) % LOGIN_HERO_COUNT;
    }

    const nextIndex =
      storedIndex === null ? 0 : (Number(storedIndex) + 1) % LOGIN_HERO_COUNT;

    localStorage.setItem(LOGIN_HERO_INDEX_KEY, String(nextIndex));
    sessionStorage.setItem(LOGIN_HERO_VISIT_KEY, '1');

    return nextIndex;
  } catch {
    return 0;
  }
}

/**
 * Picks the desktop login hero for this browser tab.
 * Advances to the next image once per tab session (including after logout).
 */
export function resolveLoginHeroSlide(): LoginHeroSlide {
  const index = resolveLoginHeroIndex();
  return LOGIN_HERO_SLIDES[index] ?? LOGIN_HERO_SLIDES[0];
}
