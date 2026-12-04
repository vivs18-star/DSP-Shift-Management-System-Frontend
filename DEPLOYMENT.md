# Deployment

This repo deploys the React/Vite frontend to S3 + CloudFront via GitHub
Actions. Three environments map to three branches:

| Branch            | Env name   | S3 bucket                                  | CloudFront ID    | URL                                   |
| ----------------- | ---------- | ------------------------------------------ | ---------------- | ------------------------------------- |
| `testing`         | testing    | `rivergrand-frontend-testing-133458266866` | `E1SF7GI95Z8EF3` | https://d28h7ywkjusbqt.cloudfront.net |
| `staging`         | staging    | `rivergrand-frontend-staging-133458266866` | `E2JKX44QPJVNML` | https://d3s4ohzrv3rgmb.cloudfront.net |
| `development-aws` | production | `rivergrand-frontend-133458266866`         | `E1Q237J8SYT8FF` | https://d3laadpdxt5j5.cloudfront.net  |

Promotion flow: `development` → `testing` → `staging` → `development-aws`.
Pushes to `development` do **not** deploy. Open a PR into `testing` to start
the chain.

## How auth works (no GitHub secrets needed)

We use **GitHub OIDC** to assume an AWS IAM role at deploy time. There are no
long-lived AWS access keys anywhere — no `AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY`, or anything similar in repo Secrets. If you see them
listed somewhere, that's stale documentation.

The IAM role is `arn:aws:iam::133458266866:role/rivergrand-gha-deploy`. Its
trust policy is scoped to:

- `repo:503cm/RiverGrandFrontend:*`
- `repo:503cm/RiverGrandAPI:*`

and it has only the AWS permissions this workflow needs:

- ECR push/pull (API repo only)
- ECS describe + register-task-definition + update-service (API repo only)
- S3 sync to the three frontend buckets above\n- CloudFront `CreateInvalidation` on the three distributions above

## Build-time env vars (`VITE_*`)

`VITE_BASE_URL` (API base URL), `VITE_APP_BASE_URL` (frontend public URL), and
`VITE_DSP_TUTORIAL_URL` (DSP tutorial URL shown on DSP login) are set inside
`.github/workflows/deploy-aws.yml` based on the branch. They point at public
CloudFront/application domains, so they're not secret. **Edit the workflow
file** to change them, not repo settings.

## Sentry (error monitoring + source maps)

Sentry is optional: every build works without it. These repository secrets
turn it on (AWS auth still needs none):

| Secret              | Used as                  | Notes                                                    |
| ------------------- | ------------------------ | -------------------------------------------------------- |
| `SENTRY_DSN`        | `VITE_SENTRY_DSN`        | DSN of the `rivergrand-frontend` project (public value)  |
| `SENTRY_AUTH_TOKEN` | source-map upload        | Org auth token with `project:releases` scope             |
| `SENTRY_ORG`        | source-map upload        | Org slug                                                 |
| `SENTRY_PROJECT`    | source-map upload        | `rivergrand-frontend`                                    |

```bash
gh secret set SENTRY_DSN        --repo Altis-Software/UnitydspFrontend
gh secret set SENTRY_AUTH_TOKEN --repo Altis-Software/UnitydspFrontend
gh secret set SENTRY_ORG        --repo Altis-Software/UnitydspFrontend
gh secret set SENTRY_PROJECT    --repo Altis-Software/UnitydspFrontend --body rivergrand-frontend
```

For each stage (testing, staging, production), `deploy-aws.yml` sets these in the build:

- `VITE_SENTRY_ENVIRONMENT`: the env name from the table above (`testing`,
  `staging`, `production`).
- `VITE_SENTRY_RELEASE`: the commit SHA (`github.sha`). It matches the API's
  `SENTRY_RELEASE`, so one deploy has the same release name in both projects.

`src/lib/sentry/initSentry.ts` (called from `src/main.tsx`) starts Sentry only
when `VITE_SENTRY_DSN` is set and only in production builds. Local dev and
builds without the secret send nothing.

**Source maps.** `vite build` always writes hidden source maps
(`build.sourcemap: 'hidden'`). When `SENTRY_AUTH_TOKEN` is set,
`@sentry/vite-plugin` uploads them under `VITE_SENTRY_RELEASE` and deletes
`dist/**/*.map`. Next, the workflow's "Remove leftover source maps" step deletes any
`.map` file still in `dist/`, with or without the token. It runs before the S3
sync, so `.map` files are never published to any stage.

## What if a deploy fails?

1. Check the Actions tab for the run. Most failures fall into:
   - `npm run build` errors → fix in code, re-push.
   - "Could not assume role" → trust policy or role-name drift; ping
     Patrick.
   - `aws s3 sync` permission denied → IAM policy lost the bucket; ping
     Patrick.
2. The current bucket contents are not deleted on a failed run, so the live
   site stays up.

## Manual deploy (emergency)

If the workflow is wedged, anyone with `503cm-temp` AWS access can run
locally:

```bash
npm ci
VITE_BASE_URL=https://d1yd32939ptc62.cloudfront.net \
VITE_APP_BASE_URL=https://d3s4ohzrv3rgmb.cloudfront.net \
  npm run build

AWS_PROFILE=503cm-temp aws s3 sync dist/ \
  s3://rivergrand-frontend-staging-133458266866 --delete

AWS_PROFILE=503cm-temp aws cloudfront create-invalidation \
  --distribution-id E2JKX44QPJVNML --paths "/*"
```

Substitute the right env's bucket + distribution + URLs from the table above.
