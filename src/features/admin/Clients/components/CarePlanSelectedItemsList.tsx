import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import {
  CarePlanFrequencyEditor,
  type CarePlanItemFormRow
} from './CarePlanFrequencyEditor';

import type { CreateClientSchemaType } from '@schema/clientSchema';

export type CarePlanSelectedField = NonNullable<
  CreateClientSchemaType['carePlanItems']
>[number] & { _key: string };

interface CarePlanSelectedItemsListProps {
  items: CarePlanSelectedField[];
  startIndex?: number;
  editingIndex: number | null;
  editLabel: string;
  onEditLabelChange: (value: string) => void;
  onStartEdit: (index: number, label: string) => void;
  onCommitEdit: (index: number) => void;
  onCancelEdit: () => void;
  onRemove: (index: number) => void;
  onUpdate: (
    index: number,
    row: NonNullable<CreateClientSchemaType['carePlanItems']>[number]
  ) => void;
  parseLabel: (label: unknown) => string;
  portalRootId: string;
  onViewDocumentLink?: (args: {
    itemLabel: string;
    documentLink: NonNullable<CarePlanItemFormRow['documentLink']>;
  }) => void;
}

const CarePlanSelectedItemsList = ({
  items,
  startIndex = 0,
  editingIndex,
  editLabel,
  onEditLabelChange,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onRemove,
  onUpdate,
  parseLabel,
  portalRootId,
  onViewDocumentLink
}: CarePlanSelectedItemsListProps) => {
  const { t } = useTranslation('clients');

  return (
    <ul className="divide-y divide-border">
      {items.map((field, offset) => {
        const index = startIndex + offset;
        return (
          <li
            key={field._key}
            className="flex flex-col gap-2 bg-card px-3 py-3"
          >
            <div className="flex items-center gap-2">
              {editingIndex === index ? (
                <input
                  autoFocus
                  className="min-w-0 flex-1 rounded-14px border border-primary bg-card px-3 py-2.5 text-sm text-foreground shadow-[0_0_0_1px_var(--primary)] outline-none focus:outline-none"
                  value={editLabel}
                  onChange={(e) => onEditLabelChange(e.target.value)}
                  onBlur={() => onCommitEdit(index)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onCommitEdit(index);
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      onCancelEdit();
                    }
                  }}
                />
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                    {parseLabel(field.label)}
                  </span>
                  {field.documentLink ? (
                    onViewDocumentLink ? (
                      <button
                        type="button"
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-10px font-semibold uppercase tracking-wide text-primary hover:bg-primary/15"
                        title={t('form.viewLinkedChecklistSection', {
                          defaultValue: 'View linked section'
                        })}
                        onClick={() =>
                          onViewDocumentLink({
                            itemLabel: parseLabel(field.label),
                            documentLink: field.documentLink!
                          })
                        }
                      >
                        <Icon name="link" className="icon-wrapper h-3 w-3" />
                        Linked
                      </button>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-10px font-semibold uppercase tracking-wide text-primary">
                        <Icon name="link" className="icon-wrapper h-3 w-3" />
                        Linked
                      </span>
                    )
                  ) : null}
                </>
              )}
              <div className="flex shrink-0 items-center gap-0.5">
                {editingIndex === index ? (
                  <>
                    <Button
                      type="button"
                      variant="none"
                      className="p-1.5! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onCommitEdit(index)}
                      icon={
                        <Icon
                          name="validcheck"
                          className="icon-wrapper h-4 w-4 text-greendark"
                        />
                      }
                      aria-label={t('form.saveCarePlanItem')}
                    />
                    <Button
                      type="button"
                      variant="none"
                      className="p-1.5! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onCancelEdit}
                      icon={
                        <Icon
                          name="close"
                          className="icon-wrapper h-4 w-4 text-muted-foreground"
                        />
                      }
                      aria-label={t('form.cancelEditCarePlanItem')}
                    />
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="none"
                      className="p-1.5! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() =>
                        onStartEdit(index, parseLabel(field.label))
                      }
                      icon={
                        <Icon
                          name="edit"
                          className="icon-wrapper h-4 w-4 text-primary"
                        />
                      }
                      aria-label={t('form.editCarePlanItem', {
                        defaultValue: 'Edit item'
                      })}
                    />
                    <Button
                      type="button"
                      variant="none"
                      className="p-1.5! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRemove(index)}
                      icon={
                        <Icon
                          name="delete"
                          className="icon-wrapper h-4 w-4 text-red"
                        />
                      }
                      aria-label={t('form.removeCarePlanItem', {
                        defaultValue: 'Remove item'
                      })}
                    />
                  </>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-border/80 bg-muted/15 p-2.5">
              <CarePlanFrequencyEditor
                row={
                  {
                    ...field,
                    actionable: true
                  } as CarePlanItemFormRow
                }
                onChange={(row) =>
                  onUpdate(index, {
                    ...row,
                    frequency: row.frequency ?? ''
                  } as NonNullable<
                    CreateClientSchemaType['carePlanItems']
                  >[number])
                }
                portalRootId={portalRootId}
                disableCategoryChange
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default CarePlanSelectedItemsList;
