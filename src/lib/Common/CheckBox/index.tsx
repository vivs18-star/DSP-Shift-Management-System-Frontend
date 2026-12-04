import React from 'react';

import clsx from 'clsx';
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
  type UseFormRegister
} from 'react-hook-form';

interface CheckboxProps<TFormValues extends FieldValues> {
  id: string;
  label?: string | React.ReactNode;
  isChecked?: boolean;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  className?: string;
  labelPlacement?: 'start' | 'end';
  name?: Path<TFormValues>;
  value?: string | boolean;
  isDefaultChecked?: boolean;
  labelClass?: string;
  parentClassName?: string;
  isDisabled?: boolean;
  register?: UseFormRegister<TFormValues>;
  control?: Control<TFormValues>;
  error?: string;
  errorClass?: string;
}

const CheckboxFieldInner = <TFormValues extends FieldValues>(
  props: CheckboxProps<TFormValues>,
  ref: React.Ref<HTMLDivElement>
) => {
  const {
    id,
    label,
    isChecked,
    isDefaultChecked,
    isDisabled = false,
    onChange,
    className,
    labelPlacement = 'end',
    name,
    value,
    labelClass,
    parentClassName,
    register,
    control,
    error,
    errorClass
  } = props;

  const renderLabel = () =>
    label ? (
      <label
        htmlFor={id}
        className={clsx(
          'checkRadioLabel',
          labelClass,
          isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        )}
      >
        {label}
      </label>
    ) : null;

  const isControlled = 'isChecked' in props;

  return (
    <>
      <div
        ref={ref}
        key={name || id}
        className={clsx('checkboxFieldRG relative', parentClassName)}
      >
        {labelPlacement === 'start' && renderLabel()}
        {name && control ? (
          <Controller
            name={name}
            control={control}
            render={({ field }) => (
              <input
                id={id}
                type="checkbox"
                name={field.name}
                disabled={isDisabled}
                checked={Boolean(field.value)}
                aria-invalid={Boolean(error) || undefined}
                onChange={(e) => {
                  field.onChange(e.target.checked);
                  onChange?.(e);
                }}
                className={clsx(
                  'checkbox_icon h-18px w-18px rounded cursor-pointer',
                  className,
                  isDisabled && 'cursor-not-allowed'
                )}
                defaultChecked={isDefaultChecked}
              />
            )}
          />
        ) : (
          <input
            id={id}
            type="checkbox"
            value={value as string}
            disabled={isDisabled}
            aria-invalid={Boolean(error) || undefined}
            {...(isControlled
              ? { checked: isChecked ?? false }
              : { defaultChecked: isDefaultChecked })}
            {...(register && name ? register(name) : {})}
            name={name}
            onChange={(e) => {
              if (register && name) {
                register(name).onChange(e);
              }
              if (onChange) {
                onChange(e);
              }
            }}
            className={clsx(
              'checkbox_icon h-18px w-18px rounded cursor-pointer',
              className,
              isDisabled && 'cursor-not-allowed'
            )}
          />
        )}

        {labelPlacement === 'end' && renderLabel()}
      </div>
      {error && (
        <p className={clsx('text-xs text-red-500 mt-1.5', errorClass)}>
          {error}
        </p>
      )}
    </>
  );
};

export const CheckboxField = React.forwardRef(CheckboxFieldInner) as <
  TFormValues extends FieldValues
>(
  props: CheckboxProps<TFormValues> & { ref?: React.Ref<HTMLDivElement> }
) => React.ReactElement;

export default CheckboxField;
