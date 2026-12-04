import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import locator from '@locator/babel-jsx';

const pwaManifest = {
  name: 'Rever Grand',
  short_name: 'RG',
  description: 'Rever Grand Nurse Staffing Application',
  theme_color: '#000000',
  background_color: '#ffffff',
  display: 'standalone' as const,
  icons: [
    {
      src: '/icons/HVA-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any'
    },
    {
      src: '/icons/HVA-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any'
    },
    {
      src: '/icons/HVA-512.svg',
      sizes: '512x512',
      type: 'image/svg+xml',
      purpose: 'any maskable'
    }
  ],
  screenshots: [
    {
      src: '/screenshots/pwa-mobile.png',
      sizes: '1024x1024',
      type: 'image/png',
      form_factor: 'narrow' as const,
      label: 'Mobile Dashboard'
    },
    {
      src: '/screenshots/pwa-desktop.png',
      sizes: '1024x1024',
      type: 'image/png',
      form_factor: 'wide' as const,
      label: 'Desktop Dashboard'
    }
  ]
};

/** Locator embeds the absolute file path in generated JS, so it only runs
 *  under `vite serve`: deployed bundles would ship CI paths and extra bytes.
 *  On Windows that path uses backslashes, so folders like `\utils` / `\user*`
 *  become invalid `\u` unicode escapes and Vite returns 500 for those modules. */
const reactBabelPlugins = (command: 'serve' | 'build') =>
  command === 'serve' && process.platform !== 'win32' ? [locator] : [];

/** Changes every build — used to bust stale SW / browser caches after deploy. */
const appBuildId = `${process.env.npm_package_version ?? '0'}-${Date.now()}`;

/**
 * Split heavy node_modules (and locale JSON) into stable chunks so the main
 * App shell stays under Workbox's precache size limit.
 *
 * IMPORTANT (React 19): never put Highcharts / chart libs in a separate
 * `manualChunks` bucket from React. Rollup parks `commonjsHelpers` in the
 * charts chunk, creating `vendor-react ↔ vendor-charts` cycles that crash
 * at runtime with:
 *   Cannot set properties of undefined (setting 'Activity')
 * Keep React core (+ helpers) together; let dynamically imported Highcharts
 * form its own async chunk via Rollup's automatic code-splitting instead.
 */
function vendorManualChunk(id: string): string | undefined {
  if (
    id.includes('/providers/shiftTrackingContext') ||
    id.includes('\\providers\\shiftTrackingContext')
  ) {
    return 'rg-shift-tracking-context';
  }

  if (id.includes('/locales/') || id.includes('\\locales\\')) {
    return 'locales';
  }

  // Keep Rollup CJS helpers with React so chart/editor libs cannot own them.
  if (id.includes('commonjsHelpers')) {
    return 'vendor-react';
  }

  if (!id.includes('node_modules')) return undefined;

  if (id.includes('moment')) return 'vendor-moment';
  // Do NOT force highcharts into vendor-charts — see comment above.
  if (id.includes('leaflet')) return 'vendor-maps';
  if (id.includes('pdfjs-dist') || id.includes('@react-pdf')) {
    return 'vendor-pdf';
  }
  if (id.includes('twilio')) return 'vendor-twilio';
  if (id.includes('@xyflow')) return 'vendor-xyflow';
  if (id.includes('react-quill') || id.includes('/quill')) {
    return 'vendor-editor';
  }
  if (id.includes('@sentry')) return 'vendor-sentry';
  if (id.includes('lodash')) return 'vendor-lodash';
  if (id.includes('@tanstack')) return 'vendor-tanstack';
  if (
    id.includes('@reduxjs') ||
    id.includes('/redux') ||
    id.includes('react-redux') ||
    id.includes('redux-persist') ||
    id.includes('redux-logger')
  ) {
    return 'vendor-redux';
  }
  if (
    id.includes('react-dom') ||
    id.includes('react-router') ||
    id.includes('/scheduler/') ||
    id.includes('react-is') ||
    id.includes('use-sync-external-store') ||
    id.includes('react/jsx-runtime') ||
    id.includes('react/jsx-dev-runtime') ||
    /[/\\]node_modules[/\\]react[/\\]/.test(id)
  ) {
    return 'vendor-react';
  }

  return undefined;
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  define: {
    'import.meta.env.VITE_APP_BUILD_ID': JSON.stringify(appBuildId)
  },
  build: {
    sourcemap: 'hidden',
    rollupOptions: {
      output: {
        manualChunks: vendorManualChunk
      }
    }
  },
  plugins: [
    react({
      babel: {
        plugins: reactBabelPlugins(command)
      }
    }),
    tailwindcss(),
    svgr({ include: '**/*.svg?react' }),
    VitePWA({
      registerType: 'autoUpdate',
      // Registration handled in appCacheBootstrap (checks for updates + reload).
      injectRegister: false,

      devOptions: {
        enabled: true, // REQUIRED for virtual:pwa-register in dev mode
        suppressWarnings: true
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        // Keep a modest ceiling so oversized assets fail CI instead of bloating
        // the offline precache. Marketing auth PNGs are excluded below and
        // runtime-cached on first view instead of raised indefinitely.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Precache the full app shell so DSP shift flows work offline (not just index.html).
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,webmanifest}'],
        // Multi‑MB auth marketing art — do not precache (same pattern as desktop heroes).
        // Still deployed via Vite → S3/CloudFront; CacheFirst on first paint below.
        globIgnores: [
          '**/authLightImage*.png',
          '**/loginMobileBG*.png',
          '**/loginOthersMobileBG*.png'
        ],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/privacy\.html$/,
          /manifest\.webmanifest/,
          /^\/src\//,
          /^\/@/
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: { networkTimeoutSeconds: 3, cacheName: 'html-cache' }
          },
          {
            urlPattern: /\/assets\/.*\.(?:js|css)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'static-assets',
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 }
            }
          },
          {
            urlPattern: /\/assets\/.*\.(?:png|jpe?g|webp|gif|svg)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'image-assets',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 30 * 24 * 60 * 60
              }
            }
          },
          {
            urlPattern: /\/api\//i,
            handler: 'NetworkOnly'
          }
        ]
      },
      manifest: pwaManifest
    }),
    ...(process.env.SENTRY_AUTH_TOKEN
      ? [
          sentryVitePlugin({
            org: process.env.SENTRY_ORG,
            project: process.env.SENTRY_PROJECT,
            authToken: process.env.SENTRY_AUTH_TOKEN,
            release: {
              name: process.env.VITE_SENTRY_RELEASE
            },
            sourcemaps: {
              filesToDeleteAfterUpload: ['./dist/**/*.map']
            }
          })
        ]
      : [])
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@components': path.resolve(__dirname, './src/components'),
      '@features': path.resolve(__dirname, './src/features'),
      '@constant': path.resolve(__dirname, './src/constant'),
      '@api': path.resolve(__dirname, './src/api'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@config': path.resolve(__dirname, './src/config'),
      '@helper': path.resolve(__dirname, './src/helper'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@redux': path.resolve(__dirname, './src/redux'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@schema': path.resolve(__dirname, './src/schema'),
      '@router': path.resolve(__dirname, './src/router')
    }
  }
}));
