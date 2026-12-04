import { useEffect, useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';
import { createPortal } from 'react-dom';

export type RecipientOption = {
  value: string;
  label: string;
  subLabel?: string;
  badge?: string;
};

type DropdownPosition = {
  top: number;
  left: number;
  width: number;
};

const SearchableMultiSelect = ({
  title,
  isRequired = false,
  placeholder,
  items,
  selected,
  onChange
}: {
  title: string;
  isRequired?: boolean;
  placeholder: string;
  items: RecipientOption[];
  selected: string[];
  onChange: (values: string[]) => void;
}) => {
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [dropdownPosition, setDropdownPosition] =
    useState<DropdownPosition | null>(null);
  const selectedItems = items.filter((item) => selected.includes(item.value));
  const selectedSet = new Set(selected);
  const filteredItems = items.filter((item) => {
    const needle = query.trim().toLowerCase();
    if (selectedSet.has(item.value)) return false;
    if (!needle) return true;
    return [item.label, item.subLabel, item.badge]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(needle));
  });

  const updateDropdownPosition = () => {
    if (!inputRef.current) return;
    const rect = inputRef.current.getBoundingClientRect();
    setDropdownPosition({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width
    });
  };

  const openDropdown = () => {
    updateDropdownPosition();
    setIsOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!isOpen) return;
    updateDropdownPosition();
    const handleReposition = () => updateDropdownPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        dropdownRef.current?.contains(target) ||
        inputRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const removeItem = (value: string) => {
    onChange(selected.filter((item) => item !== value));
  };

  const toggleItem = (value: string) => {
    onChange([...selected, value]);
    setQuery('');
    setIsOpen(false);
  };

  const dropdownMenu =
    isOpen && dropdownPosition
      ? createPortal(
          <div
            ref={dropdownRef}
            className="fixed z-[200] bg-card border border-border rounded-14px shadow-dropdown max-h-48 overflow-y-auto"
            style={{
              top: dropdownPosition.top,
              left: dropdownPosition.left,
              width: dropdownPosition.width
            }}
          >
            {filteredItems.length ? (
              filteredItems.map((item) => (
                <Button
                  key={item.value}
                  variant="none"
                  onClick={() => toggleItem(item.value)}
                  className="w-full px-4! py-3! text-left hover:bg-muted/50 flex items-center justify-between! transition-colors cursor-pointer rounded-10px"
                  parentClassName="w-full"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-muted-foreground truncate">
                      {item.subLabel ?? item.label}
                    </div>
                  </div>
                  {item.badge && (
                    <span className="ml-3 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary whitespace-nowrap">
                      {item.badge}
                    </span>
                  )}
                </Button>
              ))
            ) : (
              <div className="px-3 py-4 text-sm text-muted-foreground">
                No {title.toLowerCase()} found
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div>
      <label className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
        {title} ({selectedItems.length})
        {isRequired && <span className="text-red-500 ml-1">*</span>}
      </label>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {selectedItems.map((item) => (
          <div
            key={item.value}
            className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm text-primary"
          >
            <span className="max-w-[220px] truncate">
              {item.subLabel ?? item.label}
            </span>
            {item.badge && (
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold">
                {item.badge}
              </span>
            )}
            <Button
              variant="none"
              onClick={() => removeItem(item.value)}
              className="rounded-full hover:text-primary/70 cursor-pointer"
              aria-label={`Remove ${item.subLabel ?? item.label}`}
            >
              <Icon name="close" className="icon-wrapper w-3 h-3" />
            </Button>
          </div>
        ))}
        <button
          type="button"
          onClick={openDropdown}
          className={clsx(
            'inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full border border-dashed border-primary/40 bg-card px-2 text-primary transition-colors hover:bg-primary/10',
            selectedItems.length === 0 && 'px-3'
          )}
          aria-label={`Add ${title.toLowerCase()}`}
        >
          <Icon name="plus" className="icon-wrapper h-3.5 w-3.5" />
          {selectedItems.length === 0 && (
            <span className="text-sm font-medium">Add users</span>
          )}
        </button>
      </div>

      <div className="relative" ref={inputRef}>
        <InputField
          inputRef={searchInputRef}
          type="text"
          name={`email-alert-${title.toLowerCase()}-search`}
          placeholder={placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={openDropdown}
          autoComplete="new-password"
          autoCorrect="off"
          spellCheck={false}
          icon="search"
          iconFirst
        />
      </div>

      {dropdownMenu}
    </div>
  );
};

export default SearchableMultiSelect;
