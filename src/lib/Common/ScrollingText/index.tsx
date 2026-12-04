import { useEffect, useRef, useState } from 'react';

import clsx from 'clsx';

const ScrollingText = ({
  text,
  parentClassName,
  className
}: {
  text: string | React.ReactNode;
  parentClassName?: string;
  className?: string;
}) => {
  const textRef = useRef<HTMLSpanElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const [shouldAnimate, setShouldAnimate] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const isFirstRun = useRef(true);

  /* ------------------ Accurate Width Check ------------------ */
  useEffect(() => {
    if (!wrapperRef.current || !textRef.current) return;

    const checkOverflow = () => {
      requestAnimationFrame(() => {
        if (!wrapperRef.current || !textRef.current) return;

        const textWidth = textRef.current.scrollWidth;
        const wrapperWidth = wrapperRef.current.clientWidth;

        setShouldAnimate(textWidth > wrapperWidth);
      });
    };

    // First check after mount
    setTimeout(checkOverflow, 50);

    // Observe size changes
    const observer = new ResizeObserver(checkOverflow);

    observer.observe(wrapperRef.current);
    observer.observe(textRef.current);

    return () => observer.disconnect();
  }, [text]);

  /* ------------------ Animation Control ------------------ */
  useEffect(() => {
    if (!shouldAnimate) {
      setIsRunning(false);
      return;
    }

    let timeout: ReturnType<typeof setTimeout>;

    const start = (delay = 0) => {
      timeout = setTimeout(() => {
        setIsRunning(true);

        timeout = setTimeout(() => {
          setIsRunning(false);

          timeout = setTimeout(() => {
            start();
          }, 3000);
        }, 10000);
      }, delay);
    };

    if (isFirstRun.current) {
      isFirstRun.current = false;
      start(3000);
    } else {
      start();
    }

    return () => clearTimeout(timeout);
  }, [shouldAnimate]);

  return (
    <div
      ref={wrapperRef}
      className={clsx(
        'flex-1 overflow-hidden whitespace-nowrap',
        parentClassName
      )}
    >
      <h2
        className={clsx(
          'inline-flex w-max sm:text-lg leading-5 sm:leading-6 text-foreground font-semibold text-[16px] md:text-[18px]',
          isRunning && 'animate-movetext',
          className
        )}
      >
        <span ref={textRef} className={clsx(shouldAnimate && 'mr-20')}>
          {text}
        </span>

        {shouldAnimate && <span className="mr-20">{text}</span>}
      </h2>
    </div>
  );
};

export default ScrollingText;
