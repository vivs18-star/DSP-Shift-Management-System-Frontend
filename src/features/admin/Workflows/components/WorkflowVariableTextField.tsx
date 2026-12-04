import { useCallback, useEffect, useRef } from 'react';

import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { WorkflowVariableDTO } from '@api/types/workflow.dto';

type Props = {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  variables: WorkflowVariableDTO[];
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  inputClassName?: string;
  isRequired?: boolean;
  error?: string;
  inputClassNameWhenError?: string;
  onFocusField?: () => void;
  onRegisterInserter?: (inserter: (variableKey: string) => void) => void;
};

const WorkflowVariableTextField = ({
  label,
  value,
  onChange,
  variables,
  placeholder,
  multiline = false,
  rows = 3,
  inputClassName,
  isRequired = false,
  error,
  inputClassNameWhenError,
  onFocusField,
  onRegisterInserter
}: Props) => {
  const { t } = useTranslation('workflows');
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const hasVariables = (variables ?? []).length > 0;

  const insertVariableTag = useCallback(
    (variableKey: string) => {
      const tag = `{{${variableKey}}}`;
      const input = inputRef.current;
      if (!input) {
        onChange(`${value}${tag}`);
        return;
      }

      const start = input.selectionStart ?? value.length;
      const end = input.selectionEnd ?? value.length;
      const nextValue = `${value.slice(0, start)}${tag}${value.slice(end)}`;
      onChange(nextValue);

      requestAnimationFrame(() => {
        const nextCursor = start + tag.length;
        input.focus();
        input.setSelectionRange(nextCursor, nextCursor);
      });
    },
    [onChange, value]
  );

  useEffect(() => {
    onRegisterInserter?.(insertVariableTag);
  }, [insertVariableTag, onRegisterInserter]);

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
        {hasVariables ? null : (
          <span className="ml-2 text-10px text-muted-foreground">
            {t('builder.noVariablesInline')}
          </span>
        )}
        {isRequired ? (
          <span className="ml-1 text-red-500" aria-hidden>
            *
          </span>
        ) : null}
      </label>

      {multiline ? (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          className={clsx(
            inputClassName,
            'resize-none',
            error && inputClassNameWhenError
          )}
          value={value}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocusField}
          placeholder={placeholder}
        />
      ) : (
        <input
          ref={(el) => {
            inputRef.current = el;
          }}
          className={clsx(inputClassName, error && inputClassNameWhenError)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocusField}
          placeholder={placeholder}
        />
      )}
      {error ? (
        <p className="text-11px font-medium text-red-500">{error}</p>
      ) : null}
    </div>
  );
};

export default WorkflowVariableTextField;
