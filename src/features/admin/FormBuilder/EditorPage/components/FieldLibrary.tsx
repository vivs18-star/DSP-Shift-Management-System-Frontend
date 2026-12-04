import { useEffect, useMemo, useRef, useState } from 'react';

import { useDraggable } from '@dnd-kit/core';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { InputField } from '@lib/Common/Input';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { FormFieldType } from '../../api/types';

type LibraryViewMode = 'grid' | 'list';
type FieldCategoryKey = 'basic' | 'dateTime' | 'choice' | 'advanced' | 'layout';

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

interface FieldTypeItem {
  type: FormFieldType;
  category: FieldCategoryKey;
}

export const FIELD_TYPES: FieldTypeItem[] = [
  { type: 'text', category: 'basic' },
  { type: 'textarea', category: 'basic' },
  { type: 'number', category: 'basic' },
  { type: 'date', category: 'dateTime' },
  { type: 'time', category: 'dateTime' },
  { type: 'checkbox', category: 'choice' },
  { type: 'radio', category: 'choice' },
  { type: 'select', category: 'choice' },
  { type: 'file_upload', category: 'advanced' },
  { type: 'signature', category: 'advanced' },
  { type: 'section_header', category: 'layout' },
  { type: 'instructions', category: 'layout' }
];

interface LocalizedFieldTypeItem extends FieldTypeItem {
  label: string;
  shortLabel: string;
}

interface DraggableFieldItemProps {
  fieldType: LocalizedFieldTypeItem;
  layout: 'sidebar' | 'mobile';
  viewMode: LibraryViewMode;
  onAddField: () => void;
}

function DraggableFieldItem({
  fieldType,
  layout,
  viewMode,
  onAddField
}: DraggableFieldItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-${fieldType.type}`,
    data: { type: 'library-field', fieldType: fieldType.type }
  });

  const isMobile = layout === 'mobile';
  const isCompactGrid = isMobile && viewMode === 'grid';
  const didDragRef = useRef(false);

  useEffect(() => {
    if (isDragging) {
      didDragRef.current = true;
    }
  }, [isDragging]);

  const handleClick = () => {
    if (!isMobile) return;
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    onAddField();
  };

  return (
    <Button
      variant="none"
      buttonRef={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      onDoubleClick={isMobile ? undefined : onAddField}
      parentClassName={isCompactGrid ? 'min-w-0 w-full' : 'w-full'}
      className={clsx(
        'form-builder-library-item rounded! border border-border/60 bg-background text-foreground transition-colors cursor-grab active:cursor-grabbing touch-none select-none',
        isDragging && 'opacity-50 border-primary bg-primary/10',
        isCompactGrid
          ? 'flex min-h-8 w-full items-center justify-center px-1! py-1! text-center text-[10px]! leading-tight hover:bg-muted'
          : 'flex w-full items-center gap-2! border-transparent p-2! text-left text-xs! hover:bg-muted'
      )}
      tooltip={fieldType.label}
    >
      {!isCompactGrid && (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-semibold text-primary">
          {fieldType.shortLabel?.charAt(0) ?? '?'}
        </span>
      )}
      <span className={clsx(isCompactGrid ? 'line-clamp-2 w-full' : 'flex-1')}>
        {isCompactGrid ? fieldType.shortLabel : fieldType.label}
      </span>
    </Button>
  );
}

interface FieldLibraryProps {
  onAddField: (type: FormFieldType) => void;
  layout?: 'sidebar' | 'mobile';
}

const FieldLibrary = ({
  onAddField,
  layout = 'sidebar'
}: FieldLibraryProps) => {
  const { t } = useTranslation('formBuilder');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(true);
  const [viewMode] = useState<LibraryViewMode>(
    layout === 'mobile' ? 'grid' : 'list'
  );
  const isMobile = layout === 'mobile';

  const localizedTypes = useMemo<LocalizedFieldTypeItem[]>(
    () =>
      FIELD_TYPES.map((ft) => ({
        ...ft,
        label: asText(t(`library.types.${ft.type}.label`)),
        shortLabel: asText(t(`library.types.${ft.type}.shortLabel`))
      })),
    [t]
  );

  const filtered = searchQuery.trim()
    ? localizedTypes.filter((ft) => {
        const q = searchQuery.toLowerCase();
        return (
          ft.label.toLowerCase().includes(q) ||
          ft.shortLabel.toLowerCase().includes(q)
        );
      })
    : localizedTypes;

  const categories = [...new Set(filtered.map((ft) => ft.category))];

  const libraryToolbar = isMobile ? (
    <div className="mt-2 space-y-2">
      <InputField
        type="Search"
        placeholder={t('library.searchPlaceholder')}
        icon="search"
        iconFirst
        iconClassName="text-muted-foreground"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        parentClassName="w-full"
        inputClassName="min-h-10! py-2! text-sm!"
      />
    </div>
  ) : (
    <div className="page-toolbar">
      <InputField
        type="Search"
        placeholder={t('library.searchPlaceholder')}
        icon="search"
        iconFirst
        iconClassName="text-muted-foreground"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        parentClassName="min-w-0 w-full flex-1"
        inputClassName="min-h-10! py-2! text-sm!"
      />
    </div>
  );

  return (
    <div
      className={clsx(
        'bg-card border-border flex flex-col shrink-0',
        isMobile
          ? 'sticky top-0 z-20 w-full border-b shadow-sm'
          : 'flex h-full w-64 flex-col overflow-hidden border-r border-border'
      )}
    >
      <div
        className={clsx(
          'border-b border-border bg-card',
          isMobile ? 'px-3 py-2.5' : 'p-4'
        )}
      >
        {isMobile ? (
          <button
            type="button"
            onClick={() => setIsExpanded((open) => !open)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span className="text-xs font-medium text-foreground">
              {t('library.title')}
            </span>
            <Icon
              name="downarrow"
              className={clsx(
                'icon-wrapper h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                isExpanded && 'rotate-180'
              )}
            />
          </button>
        ) : (
          <h3 className="mb-3 text-sm text-foreground">{t('library.title')}</h3>
        )}

        {libraryToolbar}
      </div>

      {(isExpanded || !isMobile) && (
        <div
          className={clsx(
            isMobile ? 'px-2 pb-1.5' : 'flex-1 overflow-y-auto p-3'
          )}
        >
          {categories.map((category) => (
            <div
              key={category}
              className={isMobile ? 'mb-1.5 last:mb-0' : 'mb-4'}
            >
              <p
                className={clsx(
                  'font-medium uppercase tracking-wider text-muted-foreground',
                  isMobile
                    ? 'mb-0.5 px-0.5 text-[8px]'
                    : 'mb-2 px-2 text-[10px]'
                )}
              >
                {t(`library.categories.${category}`)}
              </p>
              <div
                className={clsx(
                  viewMode === 'grid'
                    ? isMobile
                      ? 'grid grid-cols-4 gap-0.5'
                      : 'grid grid-cols-2 gap-1'
                    : 'space-y-0.5'
                )}
              >
                {filtered
                  .filter((ft) => ft.category === category)
                  .map((ft) => (
                    <DraggableFieldItem
                      key={ft.type}
                      fieldType={ft}
                      layout={layout}
                      viewMode={viewMode}
                      onAddField={() => onAddField(ft.type)}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FieldLibrary;
