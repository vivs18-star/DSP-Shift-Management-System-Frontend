import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  getLanguageNativeLabel,
  type PreferredLanguage,
  PREFERRED_LANGUAGES
} from '@/constants/preferredLanguage';

const menuItemClassName = (selected: boolean) =>
  clsx(
    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
    selected
      ? 'bg-primary/8 text-primary hover:bg-primary/12 dark:bg-primary/15 dark:hover:bg-primary/20'
      : 'text-grey500 hover:bg-grey100 hover:text-grey500 dark:text-base100 dark:hover:bg-base500 dark:hover:text-white'
  );

type LanguageSelectDropdownProps = {
  value: PreferredLanguage;
  onChange: (language: PreferredLanguage) => void;
  disabled?: boolean;
  /** Double the default compact width (welcome/setup flows). */
  doubleWidth?: boolean;
  className?: string;
};

const LanguageSelectDropdown = ({
  value,
  onChange,
  disabled = false,
  doubleWidth = false,
  className
}: LanguageSelectDropdownProps) => {
  const { t: tCommon } = useTranslation('common');
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    minWidth: number;
  } | null>(null);

  const measureMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return null;

    const rect = trigger.getBoundingClientRect();
    const menuMinWidth = doubleWidth ? 352 : Math.max(rect.width, 176);
    const estimatedMenuHeight = 220;
    const gap = 8;
    const fitsBelow =
      rect.bottom + gap + estimatedMenuHeight <= window.innerHeight - 16;
    const top = fitsBelow
      ? rect.bottom + gap
      : Math.max(16, rect.top - gap - estimatedMenuHeight);

    return {
      top,
      left: rect.left,
      minWidth: menuMinWidth
    };
  }, [doubleWidth]);

  const updateMenuPosition = useCallback(() => {
    const nextPosition = measureMenuPosition();
    if (nextPosition) {
      setMenuPosition(nextPosition);
    }
  }, [measureMenuPosition]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuPosition(null);
      return;
    }

    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    const timeoutId = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown, true);
    }, 0);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (language: PreferredLanguage) => {
    setIsOpen(false);
    if (language !== value) {
      onChange(language);
    }
  };

  const menu =
    isOpen && menuPosition ? (
      <div
        ref={menuRef}
        role="menu"
        aria-label={tCommon('language.selectLanguage')}
        className={clsx(
          'fixed z-[100] w-auto overflow-hidden rounded-xl border border-mediumDarkBorder bg-white p-1.5 shadow-[0_10px_28px_rgba(8,50,57,0.12)] dark:border-base200 dark:bg-base400',
          doubleWidth ? 'min-w-[22rem]' : 'min-w-[11rem]'
        )}
        style={{
          top: menuPosition.top,
          left: menuPosition.left,
          minWidth: menuPosition.minWidth
        }}
      >
        <p className="px-3 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide text-grey400 dark:text-base100/70">
          {tCommon('language.selectLanguage')}
        </p>
        <div className="space-y-0.5">
          {PREFERRED_LANGUAGES.map((language) => {
            const selected = value === language;
            return (
              <button
                key={language}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => handleSelect(language)}
                className={menuItemClassName(selected)}
              >
                <span>{getLanguageNativeLabel(language)}</span>
                {selected ? (
                  <Icon
                    name="check"
                    className="size-4 shrink-0 stroke-primary dark:stroke-success500"
                  />
                ) : (
                  <span className="size-4 shrink-0" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  return (
    <div
      ref={rootRef}
      className={clsx('relative inline-flex min-w-0 shrink-0', className)}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={tCommon('language.selectLanguage')}
        disabled={disabled}
        onClick={() => {
          setIsOpen((open) => {
            const nextOpen = !open;
            if (nextOpen) {
              setMenuPosition(measureMenuPosition());
            } else {
              setMenuPosition(null);
            }
            return nextOpen;
          });
        }}
        className={clsx(
          'inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-md border border-mediumDarkBorder bg-white px-3 py-2 text-xs font-semibold text-grey500 transition-all duration-200 hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-60 dark:border-base200 dark:bg-base500 dark:text-base100',
          doubleWidth ? 'min-w-[19rem]' : 'min-w-[9.5rem]',
          isOpen &&
            'border-primary/40 bg-primary/5 text-primary dark:border-primary/50 dark:bg-primary/10'
        )}
      >
        <span className="truncate whitespace-nowrap">
          {getLanguageNativeLabel(value)}
        </span>
        <Icon
          name="chevronDown"
          className={clsx(
            'size-3.5 shrink-0 stroke-grey400 transition-transform dark:stroke-base100',
            isOpen && 'rotate-180 stroke-primary dark:stroke-success500'
          )}
        />
      </button>

      {menu ? createPortal(menu, document.body) : null}
    </div>
  );
};

export default LanguageSelectDropdown;
