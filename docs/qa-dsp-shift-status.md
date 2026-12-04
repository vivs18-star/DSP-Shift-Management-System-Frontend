# QA: DSP shift status (Clock In pill and button)

The header pill (top left) and the main button on `/dsp/main` show the DSP's
shift status: "Clock In", "Go to Current Shift", or, while the app checks
whether a shift is running, "Loading shift" with a spinner. The spinner is
capped: it gives up after at most 5 s (10 s when the server reports a running
shift the device does not have yet) and the buttons then offer Clock In.

When the server check (`GET /visit/me/active`) fails, Clock In stays
available from the device's own data and `/dsp/main` shows, below the
buttons, "We could not check your shift status. You can still clock in." with
a Retry button (`[data-testid="dsp-shift-status-error"]`). Retry asks the
server again and restarts the sync.

## Forcing the failure on demand

QA accounts always get an answer, so the failure states cannot be reached
with real data. Open a DSP page with:

- `/dsp/main?qaShiftStatus=error` — the check is treated as failed: both
  buttons show an enabled "Clock In" and the error with Retry shows.
- `/dsp/main?qaShiftStatus=loading` — the check never answers: "Loading
  shift" with a spinner for at most 5 s, then Clock In plus the error with
  Retry. Retry restarts the 5 s spinner.
- `/dsp/main?qaShiftStatus=off` — back to the real status.

The value is stored in localStorage under `qaShiftStatus`, so it stays after
navigation and reloads until `?qaShiftStatus=off` (or
`localStorage.removeItem('qaShiftStatus')`). It works on local dev, `testing`
and `staging` builds and is ignored on production builds
(`VITE_SENTRY_ENVIRONMENT=production`). Without it nothing on the page
changes.

The announcements card below has its own switch, `qaAnnouncementsState`
(`empty`, `error`, `slow`, `loading`); see `docs/qa-dsp-announcements.md`.

Spanish texts to expect: "No pudimos comprobar el estado de su turno. Aún
puede registrar su entrada.", button "Reintentar".
