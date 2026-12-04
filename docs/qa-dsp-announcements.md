# QA: DSP announcements card states

The announcements card on `/dsp/main` (below Clock In,
`src/features/Caregiver/Main/components/AnnouncementBanner.tsx`) has five
states. The card root is `[data-testid="dsp-announcements-card"]` and its
`data-state` attribute names the state it is in, so a check does not depend on
the language:

| `data-state` | When                                                      | What shows                                                    |
| ------------ | --------------------------------------------------------- | ------------------------------------------------------------- |
| `loading`    | first load still in flight (at most 3 s)                  | the "Announcements" header and subtitle, with three grey card placeholders |
| `slow`       | first load still in flight after 3 s                      | "Announcements are taking longer than usual." with Retry      |
| `content`    | the feed returned announcements                           | announcement cards (carousel, View All when they overflow)    |
| `empty`      | the feed returned no announcements (or no list at all)    | "No announcements right now. Check back later."               |
| `error`      | the request failed or took longer than 20 s               | "Could not load announcements." with a Retry button           |

All texts are translated (Spanish: "No hay anuncios por el momento. Vuelve más
tarde.", "No se pudieron cargar los anuncios.", "Reintentar").

## Forcing empty, error or slow on demand

QA accounts always have announcements, so the fallback states cannot be
reached with real data. Open the page with a query parameter:

- `/dsp/main?qaAnnouncementsState=empty` — the card shows the empty state
  (`data-state="empty"`).
- `/dsp/main?qaAnnouncementsState=error` — the card shows the error state with
  Retry (`data-state="error"`; Retry refetches, but the card stays in the
  forced state until the page is loaded without the parameter).
- `/dsp/main?qaAnnouncementsState=slow` — the card shows the "taking longer
  than usual" state with Retry straight away (`data-state="slow"`).
- `/dsp/main?qaAnnouncementsState=loading` — the request is treated as never
  settling: skeletons (`data-state="loading"`) for 1.5 s, then the slow state
  (`data-state="slow"`, which stays). The forced load has its own, shorter
  clock than a real load (#1070), so the page settles on the slow state
  quickly; it is also shared by every mount, so a remount stays slow.

The 3 s budget is shared by every mount of the card and only restarts once the
feed has answered (announcements, an empty list or an error), so remounting
the page or a request that pauses and resumes cannot bring the grey cards back
(#1055, #1070).

Once the feed has loaded in a tab, the result is kept for that tab
(sessionStorage, per user, cleared on logout). A reload or "Go To Dashboard"
from the 404 page then shows those announcements straight away
(`data-state="content"`) and refreshes them in the background, instead of
waiting on the request again. Retry in the slow state lets the request still
in flight finish rather than restarting it (#1055).

The shorter `?qaAnnouncements=…` works the same way (#1033), and so does the
bare `?announcements=…` used by the QA tours (#1036). When several are
present, `qaAnnouncementsState` wins, then `qaAnnouncements`, then
`announcements`.

### Keeping the forced state across navigation and language switches

When the URL has none of the parameters, the card also reads the
`qaAnnouncementsState` key from localStorage. In the browser console run:

```js
localStorage.setItem('qaAnnouncementsState', 'error'); // or empty / slow / loading
```

then reload `/dsp/main`. The state stays forced after switching the language
(e.g. to Spanish) or navigating away and back. Remove it with
`localStorage.removeItem('qaAnnouncementsState')`.

The override is read once when the card mounts. It works on local dev,
`testing` and `staging` builds and is ignored on production builds
(`VITE_SENTRY_ENVIRONMENT=production`). Nothing else on the page changes.

## A crash inside the card

The card has its own error boundary (#1070). If anything inside it throws
while rendering, `/dsp/main` stays on screen (hero, Clock In) and the card
shows its error state (`data-state="error"`, "Could not load announcements."
with Retry, which remounts the card) instead of the whole page going blank.

Spanish texts to expect: empty "No hay anuncios por el momento. Vuelve más
tarde.", error "No se pudieron cargar los anuncios.", slow "Los anuncios están
tardando más de lo habitual.", button "Reintentar".
