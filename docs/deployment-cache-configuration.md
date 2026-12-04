# Deployment Cache Configuration

## Problem

After deploying a new frontend build, some users continue seeing old routes, stale dashboards, or encounter `ChunkLoadError` / `Failed to fetch dynamically imported module` errors. This happens because the browser or proxy caches `index.html` and serves stale versions.

## Root Cause

Vite produces content-hashed JS/CSS filenames (`assets/index-abc123.js`), so **asset files** are safe to cache indefinitely — a new build produces new hashes, so old hashes are never requested by new code.

The problem is `index.html`: it references the current build's hashed assets. If `index.html` is cached (by Nginx, the browser, or a CDN), users load old HTML that points to old JS chunks which may have been deleted from the server.

---

## Current Setup: EC2 + Nginx

Add these rules to the Nginx server block that serves the frontend. The typical config file is at `/etc/nginx/sites-available/default` or `/etc/nginx/conf.d/rivergrand.conf`.

### Full Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /var/www/rivergrand/dist;  # adjust to your build output path
    index index.html;

    # index.html — NEVER cache. Browser must always fetch fresh copy.
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires "0";
    }

    # Hashed assets (JS/CSS/fonts/images) — cache forever.
    # Safe because Vite changes the hash on every build.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Icons and manifest — cache for 1 day (they rarely change).
    location /icons/ {
        add_header Cache-Control "public, max-age=86400";
    }

    # SW file — never cache (must always be fresh for update detection).
    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # SPA fallback — all routes resolve to index.html.
    location / {
        try_files $uri $uri/ /index.html;

        # Inherited no-cache for index.html fallback responses.
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # Proxy API requests to NestJS backend.
    location /api/ {
        proxy_pass http://localhost:3000/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Minimal Changes (if you already have a working config)

If you already have an Nginx config and just need to add the cache headers, add these location blocks inside your existing `server {}`:

```nginx
# Add these BEFORE the catch-all `location /` block:

location = /index.html {
    add_header Cache-Control "no-cache, no-store, must-revalidate";
}

location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}

location = /sw.js {
    add_header Cache-Control "no-cache, no-store, must-revalidate";
}
```

And update your catch-all `location /` to also send no-cache (because `try_files` falls back to `index.html`):

```nginx
location / {
    try_files $uri $uri/ /index.html;
    add_header Cache-Control "no-cache, no-store, must-revalidate";
}
```

### Apply the Changes

```bash
# Test config syntax
sudo nginx -t

# Reload (zero-downtime)
sudo systemctl reload nginx
```

### Deployment Script Addition

After building and copying files to the server, no extra steps needed — Nginx serves headers on every request. But ensure old build files are cleaned:

```bash
#!/bin/bash
# deploy.sh — run on EC2 after pulling new code
cd /path/to/RiverGrandFrontend
npm run build
rm -rf /var/www/rivergrand/dist/assets/*   # remove old hashed chunks
cp -r dist/* /var/www/rivergrand/dist/
sudo systemctl reload nginx
```

---

## Future Setup: AWS S3 + CloudFront

When migrating from EC2 to S3 + CloudFront, replace the Nginx headers with S3 metadata and CloudFront config.

### Deploy Script for S3

```bash
#!/bin/bash
# deploy-s3.sh

BUCKET="your-bucket-name"
DISTRIBUTION_ID="your-cloudfront-distribution-id"

# 1. Upload hashed assets with long cache
aws s3 sync dist/ s3://$BUCKET/ \
  --exclude "index.html" \
  --exclude "sw.js" \
  --cache-control "public, max-age=31536000, immutable"

# 2. Upload index.html with no cache
aws s3 cp dist/index.html s3://$BUCKET/index.html \
  --cache-control "no-cache, no-store, must-revalidate" \
  --content-type "text/html"

# 3. Upload SW with no cache
aws s3 cp dist/sw.js s3://$BUCKET/sw.js \
  --cache-control "no-cache, no-store, must-revalidate" \
  --content-type "application/javascript"

# 4. Invalidate CloudFront so edge nodes fetch fresh index.html
aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/index.html" "/sw.js"
```

### CloudFront Cache Behavior

| Path Pattern  | Origin | TTL      | Cache Policy                   |
| ------------- | ------ | -------- | ------------------------------ |
| `/index.html` | S3     | 0        | Respect origin `Cache-Control` |
| `/assets/*`   | S3     | 31536000 | Managed-CachingOptimized       |
| `/sw.js`      | S3     | 0        | Respect origin `Cache-Control` |
| Default (`*`) | S3     | 0        | Respect origin `Cache-Control` |

### CloudFront Error Pages

Configure custom error responses so SPA routing works:

- **403 → /index.html** (response code 200)
- **404 → /index.html** (response code 200)

This replaces Nginx's `try_files $uri $uri/ /index.html`.

---

## Client-Side Mitigations (already implemented)

The frontend has built-in recovery for users who already have the app:

1. **Build ID comparison** (`appCacheBootstrap.ts`): Each build embeds a unique `VITE_APP_BUILD_ID`. On load, the app compares the current ID with the stored one. If they differ, it purges all caches and reloads.

2. **Chunk load error recovery**: If a `ChunkLoadError` or `Failed to fetch dynamically imported module` error occurs (old code trying to load deleted chunks), the app automatically purges caches and reloads once per session.

3. **Service Worker updates**: The SW checks for updates on tab focus and hourly. New SW versions activate immediately (`skipWaiting` + `clientsClaim`).

4. **Error boundary recovery**: The "Something went wrong" error page purges caches before reloading.

These mitigations help **returning users** but do NOT help users hitting the server fresh after a deploy — the server-side configuration above is required for that.

---

## Verification

After configuring (either Nginx or S3), verify with:

```bash
# Check index.html headers
curl -I https://your-domain.com/ | grep -i cache-control
# Expected: cache-control: no-cache, no-store, must-revalidate

# Check asset headers
curl -I https://your-domain.com/assets/index-abc123.js | grep -i cache-control
# Expected: cache-control: public, max-age=31536000, immutable
```

## Migration Checklist: EC2 → S3 + CloudFront

- [ ] Create S3 bucket with static website hosting
- [ ] Create CloudFront distribution pointing to S3
- [ ] Configure custom error pages (403/404 → /index.html with 200)
- [ ] Update deploy script from `deploy.sh` to `deploy-s3.sh`
- [ ] Update DNS to point to CloudFront
- [ ] Verify cache headers with `curl -I`
- [ ] Remove EC2 Nginx config (after DNS propagation)
