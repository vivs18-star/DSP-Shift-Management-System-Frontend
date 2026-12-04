import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_HISTORY = 40;
const TYPING_DEBOUNCE_MS = 250;

export type TextFieldHistoryApi = {
  canUndo: boolean;
  canRedo: boolean;
  /** Emit a value change and schedule a history commit after typing settles. */
  applyTyping: (next: string) => void;
  /** Commit immediately (reset, undo/redo target, voice stop, etc.). */
  commit: (next: string) => void;
  /**
   * Snapshot the current value before an external replace (e.g. AI summary).
   * The following value prop change is adopted without double-pushing.
   */
  checkpointBeforeExternalChange: () => void;
  undo: () => void;
  redo: () => void;
  /** Flush a pending typing session into history without changing the value. */
  flushTyping: () => void;
};

/**
 * Per-field undo/redo for controlled text inputs.
 * External value changes (e.g. AI Suggested Summary) are treated as commits.
 */
export function useTextFieldHistory(
  value: string,
  onChange: (next: string) => void
): TextFieldHistoryApi {
  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const presentRef = useRef(value);
  const lastEmittedRef = useRef(value);
  const typingOriginRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstSyncRef = useRef(true);
  const awaitingExternalRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [, setTick] = useState(0);

  const bump = useCallback(() => setTick((n) => n + 1), []);

  const clearTypingTimer = useCallback(() => {
    if (debounceTimerRef.current != null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const pushPast = useCallback((entry: string) => {
    const past = pastRef.current;
    if (past[past.length - 1] === entry) return;
    pastRef.current = [...past, entry].slice(-MAX_HISTORY);
  }, []);

  const flushTypingSession = useCallback(() => {
    clearTypingTimer();
    const origin = typingOriginRef.current;
    typingOriginRef.current = null;
    if (origin == null) return;
    if (origin !== presentRef.current) {
      pushPast(origin);
      futureRef.current = [];
      bump();
    }
  }, [bump, clearTypingTimer, pushPast]);

  // Adopt external value updates (AI summary, form load, parent setValue).
  useEffect(() => {
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      presentRef.current = value;
      lastEmittedRef.current = value;
      return;
    }

    if (value === presentRef.current) {
      awaitingExternalRef.current = false;
      return;
    }

    if (value === lastEmittedRef.current) {
      presentRef.current = value;
      awaitingExternalRef.current = false;
      return;
    }

    clearTypingTimer();
    typingOriginRef.current = null;

    if (!awaitingExternalRef.current) {
      pushPast(presentRef.current);
    } else {
      // checkpointBeforeExternalChange already pushed present.
      awaitingExternalRef.current = false;
    }

    futureRef.current = [];
    presentRef.current = value;
    lastEmittedRef.current = value;
    bump();
  }, [value, bump, clearTypingTimer, pushPast]);

  useEffect(() => () => clearTypingTimer(), [clearTypingTimer]);

  const emit = useCallback((next: string) => {
    presentRef.current = next;
    lastEmittedRef.current = next;
    onChangeRef.current(next);
  }, []);

  const applyTyping = useCallback(
    (next: string) => {
      if (next === presentRef.current) return;

      let startedSession = false;
      if (typingOriginRef.current == null) {
        typingOriginRef.current = presentRef.current;
        startedSession = true;
      }

      if (futureRef.current.length > 0) {
        futureRef.current = [];
        startedSession = true;
      }

      emit(next);
      clearTypingTimer();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        flushTypingSession();
      }, TYPING_DEBOUNCE_MS);

      if (startedSession) bump();
    },
    [bump, clearTypingTimer, emit, flushTypingSession]
  );

  const commit = useCallback(
    (next: string) => {
      clearTypingTimer();
      const origin = typingOriginRef.current;
      typingOriginRef.current = null;

      if (origin != null && origin !== presentRef.current) {
        pushPast(origin);
      }

      if (next === presentRef.current) {
        if (origin != null) {
          futureRef.current = [];
          bump();
        }
        return;
      }

      pushPast(presentRef.current);
      futureRef.current = [];
      emit(next);
      bump();
    },
    [bump, clearTypingTimer, emit, pushPast]
  );

  const checkpointBeforeExternalChange = useCallback(() => {
    flushTypingSession();
    pushPast(presentRef.current);
    futureRef.current = [];
    awaitingExternalRef.current = true;
    bump();
  }, [bump, flushTypingSession, pushPast]);

  const undo = useCallback(() => {
    flushTypingSession();
    const past = pastRef.current;
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    pastRef.current = past.slice(0, -1);
    futureRef.current = [...futureRef.current, presentRef.current];
    emit(previous);
    bump();
  }, [bump, emit, flushTypingSession]);

  const redo = useCallback(() => {
    clearTypingTimer();
    typingOriginRef.current = null;
    const future = futureRef.current;
    if (future.length === 0) return;
    const next = future[future.length - 1];
    futureRef.current = future.slice(0, -1);
    pushPast(presentRef.current);
    emit(next);
    bump();
  }, [bump, clearTypingTimer, emit, pushPast]);

  const typingOrigin = typingOriginRef.current;
  const canUndoFromTyping =
    typingOrigin != null && typingOrigin !== presentRef.current;

  return {
    canUndo: pastRef.current.length > 0 || canUndoFromTyping,
    canRedo: futureRef.current.length > 0,
    applyTyping,
    commit,
    checkpointBeforeExternalChange,
    undo,
    redo,
    flushTyping: flushTypingSession
  };
}
