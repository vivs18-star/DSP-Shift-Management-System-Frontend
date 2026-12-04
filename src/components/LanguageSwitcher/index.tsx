import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import { usePreferredLanguage } from '@hooks/usePreferredLanguage';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  getLanguageNativeLabel,
  LANGUAGE_SHORT_TRANSLATION_KEYS,
  LANGUAGE_TRANSLATION_KEYS,
  type PreferredLanguage,
  PREFERRED_LANGUAGES
} from '@/constants/preferredLanguage';

import LanguageChangeConfirmModal from './LanguageChangeConfirmModal';
import LanguageSelectDropdown from './LanguageSelectDropdown';

type LanguageSwitcherProps = {
  variant?: 'header' | 'sidebar';
  compact?: boolean;
  showFullLabels?: boolean;
  /** Show selected language full name below toggle on hover/focus. */
  showHoverLabel?: boolean;
  disabled?: boolean;
  className?: string;
};

const menuItemClassName = (selected: boolean) =>
  clsx(
    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
    selected
      ? 'bg-primary/8 text-primary hover:bg-primary/12 dark:bg-primary/15 dark:hover:bg-primary/20'
      : 'text-grey500 hover:bg-grey100 hover:text-grey500 dark:text-base100 dark:hover:bg-base500 dark:hover:text-white'
  );

const LanguageSwitcher = ({
  variant = 'header',
  compact = false,
  showFullLabels = false,
  showHoverLabel = false,
  disabled = false,
  className
}: LanguageSwitcherProps) => {
  const { t: tCommon } = useTranslation('common');
  const { preferredLanguage, setPreferredLanguage, isUpdatingLanguage } =
    usePreferredLanguage();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const [pendingLanguage, setPendingLanguage] =
    useState<PreferredLanguage | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const isDisabled = disabled || isUpdatingLanguage;
  const isSidebar = variant === 'sidebar';
  const isProfileField = showFullLabels;

  const currentLanguageLabel = tCommon(
    LANGUAGE_TRANSLATION_KEYS[preferredLanguage]
  );

  const measureMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    return {
      top: rect.bottom + 6,
      right: window.innerWidth - rect.right
    };
  }, []);

  const updateMenuPosition = useCallback(() => {
    const nextPosition = measureMenuPosition();
    if (nextPosition) {
      setMenuPosition(nextPosition);
    }
  }, [measureMenuPosition]);

  const toggleMenu = useCallback(() => {
    setIsOpen((open) => {
      const nextOpen = !open;
      if (nextOpen) {
        setMenuPosition(measureMenuPosition());
      } else {
        setMenuPosition(null);
      }
      return nextOpen;
    });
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

    // Defer so the opening tap does not immediately close the menu on touch.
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

  const handleSelectLanguage = (language: PreferredLanguage) => {
    setIsOpen(false);

    if (language === preferredLanguage) {
      return;
    }

    setPendingLanguage(language);
    setIsConfirmOpen(true);
  };

  const handleConfirmChange = async () => {
    if (!pendingLanguage) return;

    try {
      await setPreferredLanguage(pendingLanguage);
      setIsConfirmOpen(false);
      setPendingLanguage(null);
    } catch {
      // Keep the modal open so the user can retry or cancel.
    }
  };

  const handleDenyChange = () => {
    setIsConfirmOpen(false);
    setPendingLanguage(null);
  };

  const requestLanguageChange = (language: PreferredLanguage) => {
    if (language === preferredLanguage) return;
    setPendingLanguage(language);
    setIsConfirmOpen(true);
  };

  const confirmModal =
    pendingLanguage !== null ? (
      <LanguageChangeConfirmModal
        isOpen={isConfirmOpen}
        fromLanguage={preferredLanguage}
        toLanguage={pendingLanguage}
        isConfirming={isUpdatingLanguage}
        onConfirm={() => void handleConfirmChange()}
        onDeny={handleDenyChange}
      />
    ) : null;

  if (isProfileField) {
    const profileField = (
      <>
        <LanguageSelectDropdown
          value={preferredLanguage}
          onChange={requestLanguageChange}
          disabled={isDisabled}
          className={className}
        />
        {confirmModal}
      </>
    );

    if (!showHoverLabel) {
      return profileField;
    }

    return (
      <div className="group inline-flex shrink-0 flex-col items-end gap-1">
        {profileField}
        <span
          className="pointer-events-none text-xs text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-white/60"
          aria-hidden
        >
          {currentLanguageLabel}
        </span>
      </div>
    );
  }

  const triggerLabel = compact
    ? tCommon(LANGUAGE_SHORT_TRANSLATION_KEYS[preferredLanguage])
    : currentLanguageLabel;

  const triggerClassName = clsx(
    'inline-flex items-center justify-between gap-2 font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60',
    clsx(
      'w-auto shrink-0 rounded-md border',
      compact
        ? 'min-w-[3.5rem] px-3 py-2 text-xs'
        : 'min-w-[5.5rem] px-2.5 py-1.5 text-xs',
      isSidebar
        ? 'border-sidebar-border bg-sidebar text-sidebar-foreground hover:bg-sidebar-accent/60'
        : clsx(
            'border-mediumDarkBorder bg-white text-grey500 hover:border-primary/30 hover:bg-grey100 dark:border-base200 dark:bg-base500 dark:text-white dark:hover:bg-base400',
            isOpen &&
              'border-primary/40 bg-primary/5 text-primary dark:border-primary/50 dark:bg-primary/10'
          )
    )
  );

  // Always portal + fixed positioning so header overflow-x/y clipping cannot hide the menu.
  const menu =
    isOpen && menuPosition ? (
      <div
        ref={menuRef}
        role="menu"
        aria-label={tCommon('language.selectLanguage')}
        className="fixed z-[100] w-auto min-w-[11rem] overflow-hidden rounded-xl border border-mediumDarkBorder bg-white p-1.5 shadow-[0_10px_28px_rgba(8,50,57,0.12)] dark:border-base200 dark:bg-base400"
        style={{ top: menuPosition.top, right: menuPosition.right }}
      >
        <p className="px-3 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide text-grey400 dark:text-base100/70">
          {tCommon('language.selectLanguage')}
        </p>
        <div className="space-y-0.5">
          {PREFERRED_LANGUAGES.map((language) => {
            const selected = preferredLanguage === language;
            return (
              <button
                key={language}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                disabled={isDisabled}
                onClick={() => handleSelectLanguage(language)}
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

  const trigger = (
    <div
      ref={rootRef}
      className={clsx('relative inline-flex shrink-0 min-w-0', className)}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={tCommon('language.selectLanguage')}
        title={currentLanguageLabel}
        disabled={isDisabled}
        onClick={toggleMenu}
        className={triggerClassName}
      >
        <span className="truncate whitespace-nowrap">{triggerLabel}</span>
        <Icon
          name="chevronDown"
          className={clsx(
            'size-4 shrink-0 transition-transform',
            isOpen && 'rotate-180',
            isOpen
              ? 'stroke-primary dark:stroke-success500'
              : 'stroke-grey500 dark:stroke-white'
          )}
        />
      </button>

      {menu ? createPortal(menu, document.body) : null}

      {confirmModal}
    </div>
  );

  if (!showHoverLabel) {
    return trigger;
  }

  return (
    <div className="group inline-flex shrink-0 flex-col items-end gap-1">
      {trigger}
      <span
        className="pointer-events-none text-xs text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-white/60"
        aria-hidden
      >
        {currentLanguageLabel}
      </span>
    </div>
  );
};

export default LanguageSwitcher;
