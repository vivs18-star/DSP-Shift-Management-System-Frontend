# QA: "Update available" banner

The banner (`src/providers/AppUpdateProvider.tsx`) normally appears only when
the API reports a new app version mid-session, which QA cannot trigger on
demand.

## Showing it on demand

Open any page with `?show-update-banner=1`, for example
`/dsp/my-clients?show-update-banner=1`. The banner renders exactly as it does
for a real update and stays shown while you navigate inside the app (until a
full page load without the parameter).

In this preview mode:

- **Reload** does a plain page reload with the parameter removed (no cache
  purge), so the banner disappears.
- Navigation and idle time do not reload the page.

## What to check

- The banner sits above the app header and pushes the whole app shell down;
  the logo, Clock In, language selector, icon row and user/role box stay fully
  visible and clickable.
- At every UI scale (Settings → display) the header still starts right below
  the banner.
- Without the parameter (and without a real update) the header is unchanged.
