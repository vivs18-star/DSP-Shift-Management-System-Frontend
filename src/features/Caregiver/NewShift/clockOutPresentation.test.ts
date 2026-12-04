import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');
const layoutSource = readFileSync(
  new URL('../../../components/Layout/index.tsx', import.meta.url),
  'utf8'
);
const handleEndSource = source.slice(
  source.indexOf('const handleEndShiftAndSubmit'),
  source.indexOf('const syncBlurFlagsForImages')
);
const shiftTimesFailureSource = handleEndSource.slice(
  handleEndSource.indexOf('if (!shiftTimesValid)'),
  handleEndSource.indexOf('if (gpsPromise)')
);
const timingEndSource = source.slice(
  source.indexOf('id="shift-ended-field"'),
  source.indexOf('{showShiftLocationMaps')
);
const timingEndButtonSource = timingEndSource.slice(
  timingEndSource.indexOf('{(shiftState'),
  timingEndSource.indexOf('{errors.endedAt?.message')
);

describe('NewShift clock-out presentation', () => {
  it('renders the clock-out modal and timer CTA', () => {
    expect(source).toContain('<ClockOutConfirmModal');
    expect(source).toContain('<ShortNotesAiPromptModal');
    expect(source).toContain('<ShiftElapsedTimers');
    expect(source).toContain('<ClockOutElapsedButton');
    expect(source).toContain('openClockOutConfirmModal');
    expect(source).toContain('CLOCK_OUT_PRECHECK_VALIDATION_FIELDS');
    expect(source).toContain('setShowClockOutConfirmModal(true)');
  });

  it('centers the fixed desktop clock-out dock within the live sidebar layout', () => {
    expect(layoutSource).toContain('[--app-sidebar-offset:0px]');
    expect(layoutSource).toMatch(
      /isSidebarOpen\s*\?\s*'xl:\[--app-sidebar-offset:270px\]'\s*:\s*'xl:\[--app-sidebar-offset:78px\]'/
    );
    // Zoom-safe shell: fixed inset-0 (not h-screen/dvh) so sidebar logout +
    // footer stay pinned when UI scale > 100%.
    expect(layoutSource).toContain('fixed inset-0');
    expect(layoutSource).toContain('overflow-hidden');
    expect(layoutSource).not.toMatch(
      /flex h-screen min-w-0 \[--app-sidebar-offset:0px\]/
    );
    expect(source).toContain(
      'pointer-events-none z-40 flex justify-center px-4'
    );
    expect(source).toContain('fixed inset-x-0');
    expect(source).toContain('xl:left-[var(--app-sidebar-offset)]');
    expect(source).toContain('transition-[left] duration-300 ease-in-out');
  });

  it('keeps the mobile clock-out dock above the tall DSP bottom nav', () => {
    // Nav is ~5.75rem (raised icons + labels + safe-area padding).
    expect(source).toContain(
      'bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))]'
    );
    expect(source).not.toContain(
      'bottom-[calc(5rem+env(safe-area-inset-bottom))]'
    );
  });

  it('prechecks page documentation before opening the clock-out popup', () => {
    const openSource = source.slice(
      source.indexOf('const openClockOutConfirmModal'),
      source.indexOf('const confirmClockOut')
    );
    expect(openSource).toContain(
      'trigger(CLOCK_OUT_PRECHECK_VALIDATION_FIELDS)'
    );
    expect(openSource).toContain('hasMinimumShiftSummaryLength');
    expect(openSource).toContain('setShowShortNotesAiModal(true)');
    expect(openSource).toContain('areShiftCarePlanItemsIncomplete');
    expect(openSource).toContain('setShowCarePlanValidationError(true)');
    expect(openSource).toContain('setShowClockOutConfirmModal(true)');
    expect(openSource).not.toContain('attestation');
  });

  it('runs the same prechecks for a header-requested clock-out', () => {
    const headerRequestSource = source.slice(
      source.indexOf('if (!clockOutRequestId)'),
      source.indexOf('const confirmClockOut')
    );
    expect(headerRequestSource).toContain('clockOutPrecheckRef.current?.()');
    expect(headerRequestSource).not.toContain(
      'setShowClockOutConfirmModal(true)'
    );
    // Validating over the loading skeleton leaves no anchor to scroll to.
    expect(headerRequestSource).toContain('if (isShiftFormLoading) return;');
    expect(headerRequestSource).toContain('requestAnimationFrame');
  });

  it('routes error scrolling through the retrying anchor helpers', () => {
    expect(source).toContain(
      "scrollAnchorIntoView('shift-care-plan-checklist')"
    );
    expect(source).not.toContain(
      "document.getElementById('shift-care-plan-checklist')"
    );
    const focusSource = source.slice(
      source.indexOf('function focusValidationField'),
      source.indexOf('const SHIFT_START_VALIDATION_FIELDS')
    );
    expect(focusSource).toContain('scrollValidationFieldIntoView(field)');
    expect(focusSource).not.toContain('scrollIntoView({');
  });

  it('sends the header clock-out to the current shift page first', () => {
    const headerBarSource = readFileSync(
      new URL('../shared/DspActiveShiftHeaderBar.tsx', import.meta.url),
      'utf8'
    );
    const handleClockOutSource = headerBarSource.slice(
      headerBarSource.indexOf('const handleClockOut'),
      headerBarSource.indexOf('if (!activeShift || !activeShiftId) {')
    );
    expect(handleClockOutSource).toContain('requestClockOut(activeShiftId)');
    expect(handleClockOutSource).toContain('ROUTES.DSP_CURRENT_SHIFT.path');
  });

  it('uses a viewport-fixed global loader while the shift is submitting', () => {
    expect(source).toContain('GlobalLoader');
    expect(source).toContain(
      '<GlobalLoader isOpen={isActive} message={message} />'
    );
    expect(source).not.toContain(
      'absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background/45'
    );
  });

  it('disables header shift actions while page clock-out is in progress', () => {
    const headerBarSource = readFileSync(
      new URL('../shared/DspActiveShiftHeaderBar.tsx', import.meta.url),
      'utf8'
    );
    const providerSource = readFileSync(
      new URL('../shared/DspShiftModalProvider.tsx', import.meta.url),
      'utf8'
    );

    expect(providerSource).toContain('isClockOutInProgress');
    expect(providerSource).toContain('setClockOutInProgress');
    expect(source).toContain('setClockOutInProgress');
    expect(source).toContain('isClockOutPrechecking');
    expect(source).toContain(
      'showClockOutConfirmModal || isEndShiftProcessing'
    );

    expect(headerBarSource).toContain('isClockOutInProgress');
    expect(headerBarSource).toContain(
      'const shiftActionsLocked = isPersisting || isClockOutInProgress'
    );
    expect(headerBarSource).toContain(
      'isDisabled={shiftActionsLocked || Boolean(pause.activeLunchStartedAt)}'
    );
    expect(headerBarSource).toContain('isDisabled={isClockOutInProgress}');
    expect(headerBarSource).toContain(
      'if (!activeShiftId || isClockOutInProgress) return;'
    );
  });

  it('does not wire the running End Time button to handleShiftButton', () => {
    expect(timingEndButtonSource).not.toContain(
      'shiftState === shiftStates.RUNNING'
    );
    expect(timingEndSource).toMatch(
      /shiftState === shiftStates\.RUNNING[\s\S]{0,100}\? '—'/
    );
  });

  it('checks AI validation before toggling the shift to ended', () => {
    expect(handleEndSource.indexOf('validateAiSubmit({')).toBeLessThan(
      handleEndSource.indexOf(
        'const { nextState, gpsPromise } = await toggleShift()'
      )
    );
    expect(handleEndSource).toContain("getValues('notes')");
    expect(handleEndSource).toContain("getValues('attestation')");
    expect(handleEndSource).toContain("getValues('attestationName')");
  });

  it('stops visit tracking after AI validation and before ending the shift', () => {
    const aiValidationIndex = handleEndSource.indexOf('validateAiSubmit({');
    const stopTrackingIndex = handleEndSource.indexOf(
      'stopShiftTracking(visitId)'
    );
    const toggleIndex = handleEndSource.indexOf(
      'const { nextState, gpsPromise } = await toggleShift()'
    );

    expect(stopTrackingIndex).toBeGreaterThan(aiValidationIndex);
    expect(stopTrackingIndex).toBeLessThan(toggleIndex);
  });

  it('removes locally appended end-path logs when submit rolls back', () => {
    expect(handleEndSource).toContain(
      'const shiftLogsLengthBeforeEnd = shiftLogsRef.current.length'
    );
    expect(handleEndSource).toContain(
      'shiftLogsRef.current.splice(shiftLogsLengthBeforeEnd)'
    );
    expect(handleEndSource).toContain('await persistShiftLogs()');
  });

  it('routes failed shift-times validation through end-shift rollback', () => {
    expect(shiftTimesFailureSource).toContain(
      "throw new Error('Shift times validation failed')"
    );
    expect(shiftTimesFailureSource).not.toMatch(/\breturn\b/);
  });

  it('hides start/end maps for DSP users editing a completed shift in the modal', () => {
    expect(source).toContain('hideForDspCompletedEdit');
    expect(source).toContain('visitData?.status === SHIFT_STATUS.COMPLETED');
  });
});
