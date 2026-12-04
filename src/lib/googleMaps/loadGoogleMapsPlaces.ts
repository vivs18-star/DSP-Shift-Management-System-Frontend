const SCRIPT_ID = 'google-maps-places-sdk';
const CALLBACK_NAME = '__rgInitGoogleMapsPlaces';

type GoogleMapsWindow = Window & {
  google?: {
    maps?: {
      places?: unknown;
      event?: {
        clearInstanceListeners: (instance: unknown) => void;
      };
    };
  };
  gm_authFailure?: () => void;
  [CALLBACK_NAME]?: () => void;
};

let loadPromise: Promise<void> | null = null;

const mapsWindow = () => window as GoogleMapsWindow;

export function isGooglePlacesReady(): boolean {
  return Boolean(mapsWindow().google?.maps?.places);
}

export function loadGoogleMapsPlaces(apiKey: string): Promise<void> {
  const key = apiKey.trim();
  if (!key) {
    return Promise.reject(new Error('Google Maps API key is not configured'));
  }
  if (isGooglePlacesReady()) {
    return Promise.resolve();
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<void>((resolve, reject) => {
    const host = mapsWindow();
    let settled = false;

    const succeed = () => {
      if (settled) return;
      settled = true;
      delete host[CALLBACK_NAME];
      resolve();
    };

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      loadPromise = null;
      delete host[CALLBACK_NAME];
      reject(error);
    };

    host.gm_authFailure = () => {
      fail(new Error('Google Maps authentication failed'));
    };

    host[CALLBACK_NAME] = succeed;

    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      if (isGooglePlacesReady()) {
        succeed();
        return;
      }
      existing.addEventListener('load', () => succeed(), { once: true });
      existing.addEventListener(
        'error',
        () => fail(new Error('Failed to load Google Maps Places')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      key
    )}&callback=${CALLBACK_NAME}&libraries=places&v=weekly`;
    script.onerror = () => fail(new Error('Failed to load Google Maps Places'));
    document.head.appendChild(script);
  });

  return loadPromise;
}

export function clearGooglePlacesListeners(instance: unknown): void {
  mapsWindow().google?.maps?.event?.clearInstanceListeners(instance);
}
