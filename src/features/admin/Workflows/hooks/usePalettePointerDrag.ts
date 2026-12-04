import { useCallback, useEffect, useRef, useState } from 'react';

const DRAG_THRESHOLD_PX = 10;

export type PaletteDragGhost<T extends string> = {
  type: T;
  x: number;
  y: number;
};

type UsePalettePointerDragOptions<T extends string> = {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  screenToFlowPosition: (pos: { x: number; y: number }) => {
    x: number;
    y: number;
  };
  onDrop: (type: T, position: { x: number; y: number }) => void;
};

export function usePalettePointerDrag<T extends string>({
  canvasRef,
  screenToFlowPosition,
  onDrop
}: UsePalettePointerDragOptions<T>) {
  const [ghost, setGhost] = useState<PaletteDragGhost<T> | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const dragRef = useRef<{
    type: T;
    startX: number;
    startY: number;
  } | null>(null);
  const didDragRef = useRef(false);

  const onPalettePointerDown = useCallback(
    (type: T, e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      didDragRef.current = false;
      dragRef.current = { type, startX: e.clientX, startY: e.clientY };
      setIsTracking(true);
    },
    []
  );

  const consumeClickIfDragged = useCallback(() => {
    if (!didDragRef.current) return false;
    didDragRef.current = false;
    return true;
  }, []);

  useEffect(() => {
    if (!isTracking) return;

    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const distance = Math.hypot(
        e.clientX - drag.startX,
        e.clientY - drag.startY
      );
      if (distance <= DRAG_THRESHOLD_PX) return;

      didDragRef.current = true;
      setGhost({ type: drag.type, x: e.clientX, y: e.clientY });
    };

    const finish = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag && didDragRef.current) {
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;

          if (inside) {
            onDrop(
              drag.type,
              screenToFlowPosition({ x: e.clientX, y: e.clientY })
            );
          }
        }
      }

      dragRef.current = null;
      setGhost(null);
      setIsTracking(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [isTracking, canvasRef, onDrop, screenToFlowPosition]);

  useEffect(() => {
    if (!ghost) return;

    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
    };
  }, [ghost]);

  return {
    ghost,
    onPalettePointerDown,
    consumeClickIfDragged
  };
}
