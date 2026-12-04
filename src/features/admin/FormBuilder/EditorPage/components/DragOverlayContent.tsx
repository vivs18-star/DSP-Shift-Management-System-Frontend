import { useTranslation } from 'react-i18next';

import { FIELD_TYPES } from './FieldLibrary';

import type { FormFieldType } from '../../api/types';

interface DragOverlayContentProps {
  fieldType: FormFieldType;
}

const DragOverlayContent = ({ fieldType }: DragOverlayContentProps) => {
  const { t } = useTranslation('formBuilder');
  const item = FIELD_TYPES.find((ft) => ft.type === fieldType);
  const rawLabel = item ? t(`library.types.${item.type}.label`) : fieldType;
  const label = typeof rawLabel === 'string' ? rawLabel : fieldType;

  return (
    <div className="flex items-center gap-2 px-4 py-3 bg-card border-2 border-primary rounded-lg shadow-lg text-sm text-foreground cursor-grabbing">
      <span className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
        {label?.charAt(0) ?? '?'}
      </span>
      <span className="font-medium">{label}</span>
    </div>
  );
};

export default DragOverlayContent;
