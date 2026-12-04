import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { isGuestAppPath } from '@api/sessionLoginPath';
import {
  useGetMyProfile,
  useCompleteWelcomePreferences,
  useUpdateMyDisplayPreferences
} from '@api/user';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

import {
  applyUiScaleToDocument,
  type UiScaleValue
} from '@/constants/displayPreferences';
import { normalizePreferredLanguage } from '@/constants/preferredLanguage';
import WelcomeToUnityModal from '@/features/shared/WelcomePreferences/WelcomeToUnityModal';
import {
  guessBrowserTimezone,
  setPreferredTimezone
} from '@/helper/preferredTimezone';
import i18n from '@/i18n';

import type { UpdateDisplayPreferencesDTO } from '@api/types/user.dto';

type DisplayPreferencesContextValue = {
  preferredTimezone: string;
  uiScaleDesktop: UiScaleValue | null;
  uiScaleMobile: UiScaleValue | null;
  activeScale: UiScaleValue | null;
  isMobileDevice: boolean;
  updatePreferences: (
    preferences: UpdateDisplayPreferencesDTO
  ) => Promise<void>;
};

type ConfirmedScales = {
  desktop?: UiScaleValue;
  mobile?: UiScaleValue;
};

const DisplayPreferencesContext =
  createContext<DisplayPreferencesContextValue | null>(null);

function GuestDisplayPreferencesProvider({ children }: PropsWithChildren) {
  const timezone = useMemo(guessBrowserTimezone, []);

  useEffect(() => {
    setPreferredTimezone(timezone);
    applyUiScaleToDocument(100);
  }, [timezone]);

  const value = useMemo<DisplayPreferencesContextValue>(
    () => ({
      preferredTimezone: timezone,
      uiScaleDesktop: null,
      uiScaleMobile: null,
      activeScale: null,
      isMobileDevice: false,
      updatePreferences: async () => undefined
    }),
    [timezone]
  );

  return (
    <DisplayPreferencesContext.Provider value={value}>
      {children}
    </DisplayPreferencesContext.Provider>
  );
}

function AuthenticatedDisplayPreferencesProvider({
  children
}: PropsWithChildren) {
  const authUser = useAppSelector(currentUser);
  const { data: profile } = useGetMyProfile();
  const { mutateAsync } = useUpdateMyDisplayPreferences();
  const { mutateAsync: completeWelcomePreferences } =
    useCompleteWelcomePreferences();
  const { isMobileLayout: isMobileDevice } = useResponsiveLayout();
  const browserTimezone = useMemo(guessBrowserTimezone, []);
  const timezoneSeedAttemptedRef = useRef(false);
  const [confirmedScales, setConfirmedScales] = useState<ConfirmedScales>({});

  const preferredTimezone = profile?.preferredTimezone ?? browserTimezone;
  const uiScaleDesktop =
    confirmedScales.desktop ?? profile?.uiScaleDesktop ?? null;
  const uiScaleMobile =
    confirmedScales.mobile ?? profile?.uiScaleMobile ?? null;
  const activeScale = isMobileDevice ? uiScaleMobile : uiScaleDesktop;
  const needsWelcomeSetup =
    profile !== undefined && !profile.welcomePreferencesCompletedAt;
  const initialWelcomeLanguage = normalizePreferredLanguage(
    profile?.preferredLanguage ?? authUser.preferredLanguage
  );

  useEffect(() => {
    setConfirmedScales((current) => {
      const desktopConfirmed =
        current.desktop !== undefined &&
        profile?.uiScaleDesktop === current.desktop;
      const mobileConfirmed =
        current.mobile !== undefined &&
        profile?.uiScaleMobile === current.mobile;

      if (!desktopConfirmed && !mobileConfirmed) return current;

      return {
        ...(desktopConfirmed ? {} : { desktop: current.desktop }),
        ...(mobileConfirmed ? {} : { mobile: current.mobile })
      };
    });
  }, [profile?.uiScaleDesktop, profile?.uiScaleMobile]);

  useEffect(() => {
    if (!profile) return;

    setPreferredTimezone(preferredTimezone);
    applyUiScaleToDocument(activeScale ?? 100);

    if (
      profile.preferredTimezone === null &&
      !timezoneSeedAttemptedRef.current
    ) {
      timezoneSeedAttemptedRef.current = true;
      void mutateAsync({ preferredTimezone: browserTimezone }).catch(
        () => undefined
      );
    }
  }, [activeScale, browserTimezone, mutateAsync, preferredTimezone, profile]);

  const updatePreferences = useCallback(
    async (preferences: UpdateDisplayPreferencesDTO) => {
      await mutateAsync(preferences);

      if (
        preferences.uiScaleDesktop !== undefined ||
        preferences.uiScaleMobile !== undefined
      ) {
        setConfirmedScales((current) => ({
          ...current,
          ...(preferences.uiScaleDesktop === undefined
            ? {}
            : { desktop: preferences.uiScaleDesktop }),
          ...(preferences.uiScaleMobile === undefined
            ? {}
            : { mobile: preferences.uiScaleMobile })
        }));
      }

      if (preferences.preferredTimezone) {
        setPreferredTimezone(preferences.preferredTimezone);
      }

      const nextActiveScale = isMobileDevice
        ? preferences.uiScaleMobile
        : preferences.uiScaleDesktop;
      if (nextActiveScale !== undefined) {
        applyUiScaleToDocument(nextActiveScale);
      }
    },
    [isMobileDevice, mutateAsync]
  );

  const handleWelcomeConfirm = useCallback(
    async ({
      preferredLanguage,
      scale
    }: {
      preferredLanguage: ReturnType<typeof normalizePreferredLanguage>;
      scale: UiScaleValue;
    }) => {
      await completeWelcomePreferences({
        preferredLanguage,
        ...(isMobileDevice
          ? { uiScaleMobile: scale }
          : { uiScaleDesktop: scale })
      });

      void i18n.changeLanguage(preferredLanguage);
      document.documentElement.lang = preferredLanguage;
      applyUiScaleToDocument(scale);
      setConfirmedScales((current) => ({
        ...current,
        ...(isMobileDevice ? { mobile: scale } : { desktop: scale })
      }));
    },
    [completeWelcomePreferences, isMobileDevice]
  );

  const value = useMemo<DisplayPreferencesContextValue>(
    () => ({
      preferredTimezone,
      uiScaleDesktop,
      uiScaleMobile,
      activeScale,
      isMobileDevice,
      updatePreferences
    }),
    [
      activeScale,
      isMobileDevice,
      preferredTimezone,
      uiScaleDesktop,
      uiScaleMobile,
      updatePreferences
    ]
  );

  return (
    <DisplayPreferencesContext.Provider value={value}>
      {children}
      <WelcomeToUnityModal
        isOpen={needsWelcomeSetup}
        initialLanguage={initialWelcomeLanguage}
        onConfirm={handleWelcomeConfirm}
      />
    </DisplayPreferencesContext.Provider>
  );
}

export function DisplayPreferencesProvider({ children }: PropsWithChildren) {
  const authUser = useAppSelector(currentUser);
  // Outside RouterProvider — use the browser path so shared guest pages don't
  // fire authenticated profile fetches (which 401 and used to bounce to /login).
  const onGuestSurface =
    typeof window !== 'undefined' && isGuestAppPath(window.location.pathname);

  if (!authUser.id || onGuestSurface) {
    return (
      <GuestDisplayPreferencesProvider>
        {children}
      </GuestDisplayPreferencesProvider>
    );
  }

  return (
    <AuthenticatedDisplayPreferencesProvider key={authUser.id}>
      {children}
    </AuthenticatedDisplayPreferencesProvider>
  );
}

export function useDisplayPreferences(): DisplayPreferencesContextValue {
  const context = useContext(DisplayPreferencesContext);
  if (!context) {
    throw new Error(
      'useDisplayPreferences must be used inside DisplayPreferencesProvider'
    );
  }
  return context;
}
