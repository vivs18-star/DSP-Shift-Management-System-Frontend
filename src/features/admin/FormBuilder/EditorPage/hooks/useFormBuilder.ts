import { useCallback, useState } from 'react';

import { arrayMove } from '@dnd-kit/sortable';

import type {
  FormField,
  FormFieldType,
  FormTemplateSchema
} from '../../api/types';

let fieldCounter = 0;
function generateFieldId(): string {
  fieldCounter += 1;
  return `field_${Date.now()}_${fieldCounter}`;
}

const DEFAULT_LABELS: Record<FormFieldType, string> = {
  text: 'Text Field',
  textarea: 'Text Area',
  number: 'Number Field',
  checkbox: 'Checkbox',
  radio: 'Radio/Select',
  select: 'Dropdown',
  date: 'Date Field',
  time: 'Time Field',
  signature: 'Signature',
  section_header: 'Section Header',
  file_upload: 'File Upload',
  instructions: 'Instructions'
};

function createField(type: FormFieldType): FormField {
  return {
    id: generateFieldId(),
    type,
    label: DEFAULT_LABELS[type],
    required: false,
    order: 0,
    ...(type === 'checkbox' || type === 'radio' || type === 'select'
      ? { options: ['Option 1', 'Option 2'] }
      : {})
  };
}

interface UseFormBuilderReturn {
  fields: FormField[];
  selectedFieldId: string | null;
  selectedField: FormField | null;
  setFields: (fields: FormField[]) => void;
  addField: (type: FormFieldType) => void;
  insertFieldAt: (type: FormFieldType, index: number) => void;
  removeField: (id: string) => void;
  updateField: (id: string, updates: Partial<FormField>) => void;
  reorderFields: (activeId: string, overId: string) => void;
  selectField: (id: string | null) => void;
  getSchema: () => FormTemplateSchema;
  loadSchema: (schema: FormTemplateSchema) => void;
}

export function useFormBuilder(
  initialSchema?: FormTemplateSchema
): UseFormBuilderReturn {
  const [fields, setFields] = useState<FormField[]>(
    initialSchema?.fields ?? []
  );
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);

  const selectedField = fields.find((f) => f.id === selectedFieldId) ?? null;

  const addField = useCallback((type: FormFieldType) => {
    const newField = createField(type);
    setFields((prev) => {
      const updated = [...prev, newField].map((f, i) => ({
        ...f,
        order: i
      }));
      return updated;
    });
    setSelectedFieldId(newField.id);
  }, []);

  const insertFieldAt = useCallback((type: FormFieldType, index: number) => {
    const newField = createField(type);
    setFields((prev) => {
      const cloned = [...prev];
      cloned.splice(index, 0, newField);
      return cloned.map((f, i) => ({ ...f, order: i }));
    });
    setSelectedFieldId(newField.id);
  }, []);

  const removeField = useCallback(
    (id: string) => {
      setFields((prev) => {
        const updated = prev
          .filter((f) => f.id !== id)
          .map((f, i) => ({
            ...f,
            order: i
          }));
        return updated;
      });
      if (selectedFieldId === id) {
        setSelectedFieldId(null);
      }
    },
    [selectedFieldId]
  );

  const updateField = useCallback((id: string, updates: Partial<FormField>) => {
    setFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  }, []);

  const reorderFields = useCallback((activeId: string, overId: string) => {
    setFields((prev) => {
      const oldIndex = prev.findIndex((f) => f.id === activeId);
      const newIndex = prev.findIndex((f) => f.id === overId);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex).map((f, i) => ({
        ...f,
        order: i
      }));
    });
  }, []);

  const selectField = useCallback((id: string | null) => {
    setSelectedFieldId(id);
  }, []);

  const getSchema = useCallback((): FormTemplateSchema => {
    return { fields };
  }, [fields]);

  const loadSchema = useCallback((schema: FormTemplateSchema) => {
    setFields(schema.fields ?? []);
    setSelectedFieldId(null);
  }, []);

  return {
    fields,
    selectedFieldId,
    selectedField,
    setFields,
    addField,
    insertFieldAt,
    removeField,
    updateField,
    reorderFields,
    selectField,
    getSchema,
    loadSchema
  };
}
