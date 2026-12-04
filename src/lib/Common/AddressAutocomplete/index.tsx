import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { useDebounce } from '@hooks/useDebounce';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { AddressSuggestion } from '@api/utils/addressSuggestion';

const MIN_QUERY_LENGTH = 3;
const DROPDOWN_MAX_HEIGHT = 244;
const DROPDOWN_GAP = 4;

type DropdownPosition = {
  top: number;
  left: number;
  width: number;
};

type AddressAutocompleteInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** Fires only on picking a suggestion, so forms can expand it into parts. */
  onSelectSuggestion?: (suggestion: AddressSuggestion) => void;
  name?: string;
  label?: string;
  /** Shown while the field is empty and unfocused. */
  placeholder?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  showStatus?: boolean;
  labelClassName?: string;
  parentClassName?: string;
  onBlur?: () => void;
};

export default function AddressAutocompleteInput({
  value,
  onChange,
  onSelectSuggestion,
  name = 'address',
  label,
  placeholder,
  error,
  isRequired,
  isDisabled,
  showStatus = true,
  labelClassName,
  parentClassName,
  onBlur
}: AddressAutocompleteInputProps) {
  const { t } = useTranslation('common', { keyPrefix: 'addressAutocomplete' });
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLookupFailed, setHasLookupFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<DropdownPosition | null>(null);

  const trimmedValue = value.trim();
  const debouncedValue = useDebounce(trimmedValue, 300);
  const requestIdRef = useRef(0);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const isQueryLongEnough = debouncedValue.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!isOpen || !isQueryLongEnough || !navigator.onLine) {
      setSuggestions([]);
      setIsLoading(false);
      setHasLookupFailed(false);
      return;
    }

    setIsLoading(true);
    void addressAutocompleteRepository
      .suggest(debouncedValue)
      .then((nextSuggestions) => {
        if (requestId !== requestIdRef.current) return;
        setSuggestions(nextSuggestions);
        setHasLookupFailed(false);
        setActiveIndex(-1);
      })
      .catch((lookupError) => {
        if (requestId !== requestIdRef.current) return;
        console.warn('Address suggestions unavailable', lookupError);
        setSuggestions([]);
        setHasLookupFailed(true);
      })
      .finally(() => {
        if (requestId !== requestIdRef.current) return;
        setIsLoading(false);
      });
  }, [debouncedValue, isOpen, isQueryLongEnough]);

  const hasResults = suggestions.length > 0;
  const showPanel = isOpen && !isDisabled && hasResults;

  // The picker renders in a portal so the modal's scroll container cannot clip
  // it; that means the anchor position has to be tracked manually.
  useLayoutEffect(() => {
    if (!showPanel) return;

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const height = Math.min(
        DROPDOWN_MAX_HEIGHT,
        dropdownRef.current?.scrollHeight ?? DROPDOWN_MAX_HEIGHT
      );
      const shouldFlip =
        spaceBelow < height + DROPDOWN_GAP && rect.top > height;

      setPosition({
        top: shouldFlip
          ? rect.top - height - DROPDOWN_GAP
          : rect.bottom + DROPDOWN_GAP,
        left: rect.left,
        width: rect.width
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [showPanel, suggestions.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        anchorRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  const closeDropdown = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const selectSuggestion = (suggestion: AddressSuggestion) => {
    onChange(suggestion.address);
    onSelectSuggestion?.(suggestion);
    setSuggestions([]);
    closeDropdown();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      closeDropdown();
      return;
    }
    if (!showPanel) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) =>
        current >= suggestions.length - 1 ? 0 : current + 1
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? suggestions.length - 1 : current - 1
      );
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    } else if (event.key === 'Tab') {
      closeDropdown();
    }
  };

  /** Narrates each stage of the lookup so the field teaches its own behaviour. */
  const resolveStatus = (): string | null => {
    if (isDisabled || error) return null;
    if (hasLookupFailed) return t('unavailable');
    if (trimmedValue.length === 0) {
      return isFocused ? t('minChars', { count: MIN_QUERY_LENGTH }) : null;
    }
    if (trimmedValue.length < MIN_QUERY_LENGTH) {
      return t('minChars', { count: MIN_QUERY_LENGTH - trimmedValue.length });
    }
    if (isLoading || debouncedValue !== trimmedValue) return t('searching');
    if (hasResults) {
      return isOpen ? t('results', { count: suggestions.length }) : null;
    }
    return t('noMatches');
  };

  const status = resolveStatus();

  const panel =
    showPanel && position
      ? createPortal(
          <div
            ref={dropdownRef}
            id={listboxId}
            role="listbox"
            aria-label={t('suggestionsLabel')}
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
              maxHeight: DROPDOWN_MAX_HEIGHT
            }}
            className="fixed z-[200] overflow-x-hidden overflow-y-auto rounded-14px border border-border bg-card shadow-dropdown"
          >
            <p className="sticky top-0 z-10 border-b border-border bg-card px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t('suggestionsLabel')}
            </p>
            {suggestions.map((suggestion, index) => (
              <button
                key={suggestion.id}
                id={`${listboxId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectSuggestion(suggestion);
                }}
                className={clsx(
                  'flex w-full cursor-pointer items-start gap-2.5 border-b border-border px-3 py-2.5 text-left transition-colors last:border-b-0',
                  index === activeIndex ? 'bg-muted/60' : 'hover:bg-muted/40'
                )}
              >
                <Icon
                  name="location"
                  className="icon-wrapper mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {suggestion.primary || suggestion.address}
                  </span>
                  {suggestion.secondary ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {suggestion.secondary}
                    </span>
                  ) : null}
                </span>
              </button>
            ))}
          </div>,
          document.body
        )
      : null;

  return (
    <div className={clsx('relative', parentClassName)} ref={anchorRef}>
      <InputField
        name={name}
        type="text"
        label={label}
        labelClassName={labelClassName}
        placeholder={isFocused ? t('typingPlaceholder') : placeholder}
        value={value}
        onChange={(event) => {
          setActiveIndex(-1);
          setIsOpen(true);
          onChange(event.target.value);
        }}
        onFocus={() => {
          setIsFocused(true);
          setIsOpen(true);
        }}
        onBlur={() => {
          setIsFocused(false);
          onBlur?.();
        }}
        onKeyDown={handleKeyDown}
        isRequired={isRequired}
        isDisabled={isDisabled}
        error={error}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={listboxId}
        aria-activedescendant={
          activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
        }
      />
      {showStatus && status ? (
        <p
          aria-live="polite"
          className={clsx(
            'mt-1.5 flex items-center gap-1.5 text-xs',
            hasLookupFailed ? 'text-amber-600' : 'text-muted-foreground'
          )}
        >
          {isLoading ? (
            <span className="size-3 shrink-0 animate-spin rounded-full border border-current border-t-transparent" />
          ) : null}
          {status}
        </p>
      ) : null}
      {panel}
    </div>
  );
}
