import '@/index.css';

import { bootstrapAppCache } from '@/lib/cache/appCacheBootstrap';
import { waitForBootstrap } from '@/lib/cache/waitForBootstrap';
import { initSentry } from '@/lib/sentry/initSentry';

async function startApp() {
  try {
    initSentry();
  } catch (error) {
    console.error('[startApp] Sentry init failed', error);
  }
  // Never leave the page white (#1123): a failing, hanging or ignored-reload
  // bootstrap still ends with the app mounted.
  await waitForBootstrap(bootstrapAppCache, {
    onError: (error) =>
      console.error('[startApp] cache bootstrap failed', error)
  });

  const root = document.getElementById('root');
  if (!root) return;

  try {
    const [{ createRoot }, { default: App }] = await Promise.all([
      import('react-dom/client'),
      import('@/App')
    ]);

    createRoot(root).render(<App />);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to start the application';
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'font-family:sans-serif;padding:2rem;max-width:40rem;margin:4rem auto;text-align:center';
    const heading = document.createElement('h1');
    heading.style.fontSize = '1.5rem';
    heading.textContent = 'Something went wrong';
    const detail = document.createElement('p');
    detail.textContent = message;
    const reload = document.createElement('button');
    reload.textContent = 'Reload';
    reload.addEventListener('click', () => window.location.reload());
    wrap.append(heading, detail, reload);
    root.replaceChildren(wrap);
  }
}

void startApp();
