# RiverGrand Frontend

React SPA for the RiverGrand nurse staffing platform. Provides role-based dashboards for DSPs (Direct Support Professionals), Care Coordinators, and Admins with offline-first shift management, forms builder, workflow automation, and real-time messaging.

## Tech Stack

| Layer           | Technology                       |
| --------------- | -------------------------------- |
| Framework       | React 19                         |
| Language        | TypeScript 5.9                   |
| Build Tool      | Vite 7                           |
| Styling         | Tailwind CSS v4                  |
| State (server)  | TanStack React Query 5           |
| State (client)  | Redux Toolkit + Redux Persist    |
| Forms           | React Hook Form + Yup            |
| Routing         | React Router v7                  |
| Offline Storage | IndexedDB (via `idb`)            |
| Charts          | Highcharts                       |
| Maps            | Leaflet + React Leaflet          |
| PWA             | vite-plugin-pwa (Workbox)        |
| Real-time       | Socket.IO Client                 |
| CI/CD           | GitHub Actions → S3 + CloudFront |

## Prerequisites

- **Node.js** >= 20.19
- **npm** >= 9

## Getting Started

```bash
# 1. Clone and install
git clone https://github.com/503cm/RiverGrandFrontend.git
cd RiverGrandFrontend
npm install

# 2. Configure environment
cp .env.example .env   # or create .env manually
# Set VITE_BASE_URL to your API URL

# 3. Start dev server
npm run dev
```

The app runs at `http://localhost:5173` by default.

## Environment Variables

| Variable                | Description                                 | Example                                        |
| ----------------------- | ------------------------------------------- | ---------------------------------------------- |
| `VITE_BASE_URL`         | Backend API base URL                        | `http://localhost:3000`                        |
| `VITE_APP_BASE_URL`     | Frontend public URL (used for PWA, sharing) | `http://localhost:5173`                        |
| `VITE_DSP_TUTORIAL_URL` | DSP tutorial URL shown from DSP login       | `http://localhost:5173/training/dsp?mode=full` |

In CI/CD, these are set per-branch in `.github/workflows/deploy-aws.yml` pointing to the corresponding CloudFront distributions.

## NPM Scripts

| Script             | Description                              |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Start Vite dev server with HMR           |
| `npm run build`    | Type-check + production build to `dist/` |
| `npm run preview`  | Preview production build locally         |
| `npm run lint`     | Run ESLint                               |
| `npm run lint:fix` | Run ESLint with auto-fix                 |

## Project Structure

```
src/
├── api/              # Axios instance, API hooks (React Query)
├── assets/           # Static assets (SVG icons, images)
├── components/       # Shared UI components
├── config/           # App configuration (sidebar, routes)
├── constant/         # Enums, constants, type definitions
├── db/               # IndexedDB setup and helpers
├── features/         # Feature modules (see below)
│   ├── admin/        # Admin-specific features
│   ├── Authentication/ # Login, password reset, change password
│   ├── Caregiver/    # DSP shift management (clock-in/out, forms)
│   ├── Root/         # Root/shared layouts
│   ├── shared/       # Cross-role shared components
│   └── Supervisor/   # Care Coordinator features
├── helper/           # Utility functions
├── hooks/            # Custom React hooks
├── lib/              # Common UI library (Icon, Button, Modal, etc.)
├── pages/            # Page-level components (thin wrappers)
├── providers/        # React context providers
├── redux/            # Redux store, slices, persist config
├── router/           # Route definitions and guards
├── schema/           # Yup validation schemas
├── socket/           # Socket.IO connection management
├── styles/           # Global CSS, Tailwind config, design tokens
└── types/            # Shared TypeScript type definitions
```

### Feature Modules

| Module              | Description                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Authentication**  | Login, forgot password, change password, password-required flow                                                                                                                                              |
| **Caregiver (DSP)** | Shift lifecycle (new shift, clock-in/out, submit), care plan checklists, shift evidence                                                                                                                      |
| **Supervisor**      | Care Coordinator dashboard and management tools                                                                                                                                                              |
| **Admin**           | Full admin panel: DSP management, client management, care coordinators, forms builder, workflows, roles & permissions, reports, audit logs, system settings, action center, billing, files, groups, messages |

## Architecture

### Offline-First Design

- All shift data is saved to **IndexedDB** first, regardless of connectivity
- `synced: 0` = pending upload; `synced: 1` = confirmed by server
- `OfflineSyncProvider` auto-syncs on app load and reconnection via `bulk-upsert`
- DSP shift list reads from **IndexedDB**, not the server

### Role-Based Access

- Roles: `DSP`, `CARE_COORDINATOR`, `ADMIN`, `SUPERADMIN` (plus custom roles)
- Sidebar filtering: `getMenuItemByRole(role, permissions)` in `sidebarConfig.ts`
- Route guards: `useRoleBasedRouting.ts` — new routes must be added to the allow-list
- Custom roles are treated as ADMIN for routing/sidebar purposes

### Icon System

- Custom SVG-based — individual `.svg` files in `src/assets/svg/`
- Imported as React components via `?react` suffix
- Icon component: `src/lib/Common/Icon/index.tsx`
- No external icon library (deliberate decision for project-specific icons)

### PWA Support

- Service worker with auto-update registration
- Workbox runtime caching: `NetworkFirst` for HTML, `CacheFirst` for JS/CSS assets, `NetworkOnly` for API calls
- Installable on mobile/desktop with app manifest

## Path Aliases

Configured in `vite.config.ts` and `tsconfig.json`:

| Alias         | Path              |
| ------------- | ----------------- |
| `@`           | `src/`            |
| `@lib`        | `src/lib/`        |
| `@components` | `src/components/` |
| `@features`   | `src/features/`   |
| `@constant`   | `src/constant/`   |
| `@api`        | `src/api/`        |
| `@assets`     | `src/assets/`     |
| `@config`     | `src/config/`     |
| `@helper`     | `src/helper/`     |
| `@hooks`      | `src/hooks/`      |
| `@redux`      | `src/redux/`      |
| `@pages`      | `src/pages/`      |
| `@styles`     | `src/styles/`     |
| `@schema`     | `src/schema/`     |
| `@router`     | `src/router/`     |

## Deployment

Deployments are automated via GitHub Actions. See `DEPLOYMENT.md` for full details.

| Branch            | Environment | Hosted On       |
| ----------------- | ----------- | --------------- |
| `testing`         | Testing     | S3 + CloudFront |
| `staging`         | Staging     | S3 + CloudFront |
| `development-aws` | Production  | S3 + CloudFront |

**Promotion flow:** `development` → `testing` → `staging` → `development-aws`

Pushes to `development` do **not** trigger a deploy. Merge into `testing` to start the deployment chain.

### Key Points

- **Auth:** GitHub OIDC — no long-lived AWS keys in repo secrets
- **Build:** `npm ci` + `npm run build` with `VITE_BASE_URL` and `VITE_APP_BASE_URL` injected per-environment
- **Deploy:** `aws s3 sync` to environment-specific bucket, then CloudFront cache invalidation
- **Cache strategy:** Hashed assets get `max-age=31536000, immutable`; `index.html`, `sw.js`, and `manifest.webmanifest` get `no-cache`

## Connecting to the API

The frontend expects the API at `VITE_BASE_URL`. For local development:

1. Start the API: `cd ../RiverGrandAPI && npm run start:dev` (runs on port 3000)
2. Set `VITE_BASE_URL=http://localhost:3000` in your `.env`
3. Start the frontend: `npm run dev` (runs on port 5173)

The API has CORS configured to allow the frontend origin.
