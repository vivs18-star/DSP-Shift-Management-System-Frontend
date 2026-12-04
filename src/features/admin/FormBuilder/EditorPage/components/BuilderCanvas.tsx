import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';

import FieldCard, { FieldCardReadOnly } from './FieldCard';

import type { FormField, FormFieldType } from '../../api/types';

interface DropIndicatorProps {
  id: string;
  isActive: boolean;
}

function DropIndicator({ id, isActive }: DropIndicatorProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`transition-all duration-150 ${
        isOver || isActive
          ? 'h-12 border-2 border-dashed border-primary rounded-lg bg-primary/5 flex items-center justify-center'
          : 'h-1 hover:h-6 hover:border-2 hover:border-dashed hover:border-primary/30 hover:rounded-lg hover:bg-primary/5 group'
      }`}
    >
      {(isOver || isActive) && (
        <span className="text-xs text-primary font-medium">Drop here</span>
      )}
    </div>
  );
}

interface BuilderCanvasProps {
  fields: FormField[];
  selectedFieldId: string | null;
  onSelectField: (id: string | null) => void;
  onRemoveField: (id: string) => void;
  onAddField: (type: FormFieldType) => void;
  isOverCanvas: boolean;
  activeDropIndicator: string | null;
  readOnly?: boolean;
}

const BuilderCanvas = ({
  fields,
  selectedFieldId,
  onSelectField,
  onRemoveField,
  onAddField,
  isOverCanvas,
  activeDropIndicator,
  readOnly = false
}: BuilderCanvasProps) => {
  const { setNodeRef } = useDroppable({ id: 'builder-canvas-drop-zone' });
  const canvasShellClass = 'form-builder-canvas w-full flex flex-col';
  const emptyCanvasMinHeight =
    'min-h-[min(28dvh,260px)] xl:min-h-[min(36vh,320px)]';

  const canvasFields = fields ?? [];

  if (canvasFields.length === 0) {
    return (
      <div
        ref={setNodeRef}
        className={`${canvasShellClass} ${emptyCanvasMinHeight} items-center justify-center transition-colors ${
          readOnly
            ? 'bg-muted/30'
            : isOverCanvas
              ? 'bg-primary/5 border-2 border-dashed border-primary/40'
              : 'bg-muted/30'
        }`}
      >
        <div className="text-center p-8">
          <Icon
            name="doc"
            className="w-16 h-16 text-muted-foreground mx-auto mb-4"
          />
          <p className="text-base font-semibold text-foreground mb-2">
            {readOnly
              ? 'No fields in this version'
              : isOverCanvas
                ? 'Drop here to add field'
                : 'No fields added yet'}
          </p>
          {!readOnly && (
            <p className="text-sm text-muted-foreground mb-4 max-w-xs mx-auto">
              Drag a field from the library above (or on the left on desktop),
              or double-click to add it to your form
            </p>
          )}
          {readOnly && fields.length === 0 && (
            <p className="text-sm text-muted-foreground mb-4 max-w-xs mx-auto">
              This template has no published schema snapshot for display.
            </p>
          )}
          {!isOverCanvas && !readOnly && (
            <Button
              variant="none"
              onClick={() => onAddField('text')}
              className="inline-flex items-center gap-2! px-4! py-2! bg-primary text-primary-foreground rounded-lg! text-sm! hover:bg-primary/90 transition-colors"
            >
              <Icon name="plus" className="icon-wrapper w-4 h-4" />
              Add a Text Field
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (readOnly) {
    return (
      <div
        className={`${canvasShellClass} px-3 py-4 sm:px-4 xl:p-6 bg-muted/30`}
      >
        <div className="w-full min-w-0">
          <div className="bg-card border rounded-lg p-4 sm:p-6 border-border w-full">
            <div className="space-y-1">
              {canvasFields.map((field) => (
                <FieldCardReadOnly
                  key={field.id}
                  field={field}
                  isSelected={selectedFieldId === field.id}
                  onSelect={() => onSelectField(field.id)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={`${canvasShellClass} px-3 py-4 sm:px-4 xl:p-6 transition-colors ${
        isOverCanvas ? 'bg-primary/5' : 'bg-muted/30'
      }`}
    >
      <div className="w-full min-w-0">
        <div
          className={`bg-card border rounded-lg p-4 sm:p-6 w-full transition-colors ${
            isOverCanvas ? 'border-primary/50 shadow-md' : 'border-border'
          }`}
        >
          <SortableContext
            items={canvasFields.map((f) => f.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-1">
              {/* Drop indicator before first field */}
              <DropIndicator
                id="drop-indicator-0"
                isActive={activeDropIndicator === 'drop-indicator-0'}
              />

              {canvasFields.map((field, index) => (
                <div key={field.id}>
                  <FieldCard
                    field={field}
                    isSelected={selectedFieldId === field.id}
                    onSelect={() => onSelectField(field.id)}
                    onRemove={() => onRemoveField(field.id)}
                  />
                  {/* Drop indicator after each field */}
                  <DropIndicator
                    id={`drop-indicator-${index + 1}`}
                    isActive={
                      activeDropIndicator === `drop-indicator-${index + 1}`
                    }
                  />
                </div>
              ))}
            </div>
          </SortableContext>
        </div>
      </div>
    </div>
  );
};

export default BuilderCanvas;
