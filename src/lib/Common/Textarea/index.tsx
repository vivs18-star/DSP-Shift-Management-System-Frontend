import React from 'react';

import clsx from 'clsx';

import type { FieldValues, UseFormRegister, Path } from 'react-hook-form';

interface TextAreaProps<TFormValues extends FieldValues> {
  label?: string | React.ReactNode;
  placeholder?: string;
  error?: string;
  register?: UseFormRegister<TFormValues>; //fix
  rows?: number;
  className?: string;
  name?: string;
  parentClassName?: string;
  labelClassName?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  isDisabled?: boolean;
  isRequired?: boolean;
  value?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
}

const TextAreaInner = <TFormValues extends FieldValues>(
  {
    label,
    placeholder = '',
    error,
    register,
    rows = 4,
    className = '',
    name,
    parentClassName = '',
    onChange,
    labelClassName = '',
    isDisabled = false,
    isRequired = false,
    onKeyDown,
    onPaste,
    // value = '',
    ...otherProps
  }: TextAreaProps<TFormValues>,
  ref: React.Ref<HTMLTextAreaElement>
) => {
  return (
    <div id={name as string} className={clsx('relative', parentClassName)}>
      {label && (
        <label
          className={clsx(
            'text-muted-foreground text-sm font-medium mb-2 block leading-5',
            labelClassName
          )}
        >
          {label}
          {isRequired && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <div className="relative flex" ref={ref as React.Ref<HTMLDivElement>}>
        <textarea
          disabled={isDisabled}
          rows={rows}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={clsx(
            'w-full py-3 px-4 border border-solid border-border rounded-14px text-base text-foreground bg-input-background placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300',
            className,
            error ? 'border-red-500 focus:outline-0!' : ''
          )}
          onPaste={onPaste}
          {...otherProps}
          {...(register && name
            ? register(name as Path<TFormValues>)
            : { ref, name, onChange })}
        />
      </div>
      {error && <p className="text-red-500 text-xs mt-1.5">{error}</p>}
    </div>
  );
};

export const TextArea = React.forwardRef(TextAreaInner) as <
  TFormValues extends FieldValues = FieldValues
>(
  props: TextAreaProps<TFormValues> & { ref?: React.Ref<HTMLTextAreaElement> }
) => React.ReactElement;

export default TextArea;
