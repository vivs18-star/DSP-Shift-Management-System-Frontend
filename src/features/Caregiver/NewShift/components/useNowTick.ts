import { useEffect, useState } from 'react';

/** Local 1s clock for leaf UI — keeps the parent form from re-rendering. */
export function useNowTick(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [enabled]);

  return now;
}
