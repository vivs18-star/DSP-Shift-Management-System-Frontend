import {
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type Ref
} from 'react';

import { createPortal } from 'react-dom';
import tippy, { type Instance } from 'tippy.js/headless';

import type { Placement } from 'tippy.js';

type TooltipProps = {
  children: ReactElement<{ ref?: Ref<HTMLElement> }>;
  className?: string;
  content: ReactElement;
  disable?: boolean;
  placement?: Placement;
  interactive?: boolean;
  delay?: number | [number, number];
  /** Raise above portals that stack higher than tippy's 9999 default. */
  zIndex?: number;
  /** Allow tooltip while a modal is open (`body.modal-open` hides tippy by default). */
  allowInModal?: boolean;
};

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        ref(node);
      } else {
        ref.current = node;
      }
    }
  };
}

/** React 19: ref is a regular prop — never read `element.ref`. */
function getChildRef(
  element: ReactElement<{ ref?: Ref<HTMLElement> }>
): Ref<HTMLElement> | undefined {
  return element.props.ref;
}

function delayKey(delay: number | [number, number] | undefined): string {
  if (delay === undefined) return '';
  return Array.isArray(delay) ? delay.join(',') : String(delay);
}

const Tooltip = ({
  children,
  className = 'bg-primarybtn text-white text-sm px-2.5 py-2.5 rounded-lg shadow-2xl',
  content,
  disable = false,
  placement = 'auto',
  interactive = true,
  delay,
  zIndex,
  allowInModal = false
}: TooltipProps) => {
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);
  const instanceRef = useRef<Instance | null>(null);
  const popperElRef = useRef<HTMLDivElement | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const allowInModalRef = useRef(allowInModal);
  allowInModalRef.current = allowInModal;

  const resolvedDelayKey = delayKey(delay);

  useLayoutEffect(() => {
    if (disable || !triggerEl) {
      return;
    }

    const popperEl = document.createElement('div');
    popperElRef.current = popperEl;
    setPortalReady(true);

    const markAllowInModal = (mountedInstance: Instance) => {
      if (!allowInModalRef.current) return;
      const root =
        mountedInstance.popper.closest('[data-tippy-root]') ??
        mountedInstance.popper.parentElement;
      root?.setAttribute('data-allow-in-modal', 'true');
    };

    const instance = tippy(triggerEl, {
      placement,
      appendTo: () => document.body,
      allowHTML: true,
      interactive,
      arrow: false,
      offset: [0, 8],
      delay,
      animation: false,
      ...(zIndex === undefined ? {} : { zIndex }),
      onMount: markAllowInModal,
      onShow: (mountedInstance) => {
        markAllowInModal(mountedInstance);
        // Ensure the popper node tippy manages is still our stable portal target.
        if (
          popperElRef.current &&
          !mountedInstance.popper.contains(popperElRef.current)
        ) {
          mountedInstance.popper.appendChild(popperElRef.current);
        }
      },
      render: () => ({
        popper: popperEl
      })
    });
    instanceRef.current = instance;

    return () => {
      instance.destroy();
      instanceRef.current = null;
      popperElRef.current = null;
      setPortalReady(false);
    };
    // Intentionally depend on `resolvedDelayKey` (not `delay`) so inline
    // arrays like `[150, 100]` do not destroy/recreate tippy every render.
  }, [
    triggerEl,
    disable,
    placement,
    interactive,
    resolvedDelayKey,
    zIndex
  ]);

  useEffect(() => {
    instanceRef.current?.setProps({
      delay,
      placement,
      interactive,
      ...(zIndex === undefined ? {} : { zIndex })
    });
  }, [delay, placement, interactive, zIndex, resolvedDelayKey]);

  useEffect(() => {
    instanceRef.current?.popperInstance?.update();
  }, [content, className]);

  if (disable) {
    return children;
  }

  if (!isValidElement(children)) {
    return children;
  }

  const childRef = getChildRef(children);

  return (
    <>
      {cloneElement(children, {
        ref: mergeRefs(childRef, setTriggerEl)
      })}
      {portalReady &&
        popperElRef.current &&
        createPortal(
          <div className={className}>{content}</div>,
          popperElRef.current
        )}
    </>
  );
};

export default Tooltip;
