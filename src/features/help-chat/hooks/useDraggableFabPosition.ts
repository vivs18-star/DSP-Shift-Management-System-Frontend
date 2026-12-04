import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { BREAKPOINTS } from '@constant/breakpoints';
import { DSP_PHONE_BOTTOM_NAV_HEIGHT_PX } from '@constant/mobileLayout';

export const FAB_SIZE_PX = 56;
export const EDGE_MARGIN_PX = 16;
/** @deprecated Import `DSP_PHONE_BOTTOM_NAV_HEIGHT_PX` from `@constant/mobileLayout`. */
export const PHONE_BOTTOM_NAV_HEIGHT_PX = DSP_PHONE_BOTTOM_NAV_HEIGHT_PX;
export const GAP_ABOVE_NAV_PX = 8;
const DRAG_THRESHOLD_PX = 8;

type FabPosition = {
  x: number;
  y: number;
};

/** Survives FAB unmount (e.g. help drawer open); cleared on full page refresh. */
let sessionFabPosition: FabPosition | null = null;

function getActiveDocumentZoom() {
  const specified = Number(document.documentElement.style.zoom);
  if (!Number.isFinite(specified) || specified <= 0) {
    return 1;
  }
  return specified;
}

function getViewportSize() {
  const viewport = window.visualViewport;
  const zoom = getActiveDocumentZoom();
  if (viewport) {
    return {
      width: viewport.width / zoom,
      height: viewport.height / zoom
    };
  }

  const baseWidth = document.documentElement.clientWidth || window.innerWidth;
  const baseHeight =
    document.documentElement.clientHeight || window.innerHeight;
  return {
    width: baseWidth / zoom,
    height: baseHeight / zoom
  };
}

function clampPosition(position: FabPosition): FabPosition {
  const margin = EDGE_MARGIN_PX;
  const viewport = getViewportSize();
  const maxX = Math.max(margin, viewport.width - FAB_SIZE_PX - margin);
  const maxY = Math.max(margin, viewport.height - FAB_SIZE_PX - margin);

  return {
    x: Math.min(Math.max(margin, position.x), maxX),
    y: Math.min(Math.max(margin, position.y), maxY)
  };
}

function isPhoneViewport() {
  return window.innerWidth <= BREAKPOINTS.mobileHorizontal;
}

export function getDefaultFabPosition(): FabPosition {
  const viewport = getViewportSize();
  const bottomOffset = isPhoneViewport()
    ? PHONE_BOTTOM_NAV_HEIGHT_PX + GAP_ABOVE_NAV_PX
    : EDGE_MARGIN_PX;

  return clampPosition({
    x: viewport.width - FAB_SIZE_PX - EDGE_MARGIN_PX,
    y: viewport.height - FAB_SIZE_PX - bottomOffset
  });
}

function getInitialPosition(): FabPosition {
  if (sessionFabPosition) {
    return clampPosition(sessionFabPosition);
  }
  return getDefaultFabPosition();
}

function rememberPosition(position: FabPosition): FabPosition {
  const clamped = clampPosition(position);
  sessionFabPosition = clamped;
  return clamped;
}

export function useDraggableFabPosition() {
  const [position, setPosition] = useState<FabPosition | null>(null);
  const didDragRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    zoomAtStart: number;
  } | null>(null);

  useLayoutEffect(() => {
    setPosition(getInitialPosition());
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setPosition(() => {
        if (sessionFabPosition) {
          const next = clampPosition(sessionFabPosition);
          sessionFabPosition = next;
          return next;
        }
        return getDefaultFabPosition();
      });
    };

    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('scroll', handleResize);
    const zoomObserver = new MutationObserver(handleResize);
    zoomObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style']
    });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
      zoomObserver.disconnect();
    };
  }, []);

  const updatePosition = useCallback((next: FabPosition) => {
    setPosition(rememberPosition(next));
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || !position) return;

      didDragRef.current = false;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: position.x,
        originY: position.y,
        zoomAtStart: getActiveDocumentZoom()
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [position]
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const zoom = drag.zoomAtStart || 1;

      const deltaX = (event.clientX - drag.startX) / zoom;
      const deltaY = (event.clientY - drag.startY) / zoom;

      if (
        !didDragRef.current &&
        Math.hypot(deltaX, deltaY) >= DRAG_THRESHOLD_PX
      ) {
        didDragRef.current = true;
      }

      if (!didDragRef.current) return;

      updatePosition({
        x: drag.originX + deltaX,
        y: drag.originY + deltaY
      });
    },
    [updatePosition]
  );

  const endDrag = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      if (didDragRef.current) {
        const zoom = drag.zoomAtStart || 1;
        updatePosition({
          x: drag.originX + (event.clientX - drag.startX) / zoom,
          y: drag.originY + (event.clientY - drag.startY) / zoom
        });
      }

      dragRef.current = null;
    },
    [updatePosition]
  );

  const consumeClickIfDragged = useCallback(() => {
    if (!didDragRef.current) return false;
    didDragRef.current = false;
    return true;
  }, []);

  return {
    position,
    fabSizePx: FAB_SIZE_PX,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    consumeClickIfDragged
  };
}
