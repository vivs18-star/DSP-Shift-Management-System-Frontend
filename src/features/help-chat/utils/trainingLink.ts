import { ROUTES } from '@constant/routesPath';
import {
  getTrainingModulePath,
  parseTrainingModuleFromPath,
  type TrainingMode
} from '@features/Training/dspTrainingShared';

const isTrainingMode = (value: string | null): value is TrainingMode =>
  value === 'full' || value === 'module';

/**
 * Maps an assistant answer link to an in-app training route.
 *
 * The agent builds absolute URLs from its own `FRONTEND_BASE_URL`, which can
 * differ from the origin the user is on, so links are matched on path only to
 * keep the walkthrough inside the current app instance. Returns `null` for any
 * link that is not the DSP training page.
 *
 * The walkthrough bounces back to Main without a valid `mode`, so one
 * is always supplied: the signalled module when present, otherwise full.
 */
export const resolveTrainingNavigation = (href?: string): string | null => {
  if (!href) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return null;
  }

  const basePath = ROUTES.DSP_TRAINING.path;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (pathname !== basePath && !pathname.startsWith(`${basePath}/`)) {
    return null;
  }

  const trainingModule = parseTrainingModuleFromPath(pathname);
  const requestedMode = url.searchParams.get('mode');
  const mode: TrainingMode =
    isTrainingMode(requestedMode) &&
    (requestedMode === 'full' || trainingModule)
      ? requestedMode
      : trainingModule
        ? 'module'
        : 'full';

  return `${getTrainingModulePath(trainingModule)}?mode=${mode}`;
};
