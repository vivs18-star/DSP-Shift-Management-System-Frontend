import {
  forwardRef,
  type ChangeEvent,
  type ChangeEventHandler,
  type FocusEventHandler,
  type HTMLInputTypeAttribute,
  type InputHTMLAttributes,
  type Ref,
  useRef
} from 'react';

import clsx from 'clsx';

import { Icon, type IconNameType } from '@/lib/Common/Icon';

import type { FieldValues, Path, UseFormRegister } from 'react-hook-form';

function assignRef<T>(ref: Ref<T> | undefined, value: T) {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
    return;
  }
  (ref as React.MutableRefObject<T>).current = value;
}

export interface InputFieldProps<
  TFormValues extends FieldValues
> extends InputHTMLAttributes<HTMLInputElement> {
  onChange?: ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  type: HTMLInputTypeAttribute;
  label?: string;
  labelClassName?: string;
  isRequired?: boolean;
  icon?: IconNameType;
  onIconClick?: () => void;
  register?: UseFormRegister<TFormValues>;
  inputClassName?: string;
  parentClassName?: string;
  inputParentClassName?: string;
  value?: string | number | undefined;
  isDisabled?: boolean;
  name?: Path<TFormValues>;
  error?: string;
  errorClass?: string;
  multiple?: boolean | undefined;
  accept?: string;
  maxLength?: number;
  iconClassName?: string;
  iconFirst?: boolean;
  iconLast?: boolean;
  lastIconParentClassName?: string;
  lastIconClassName?: string;
  viewPasswordIcon?: boolean;
  info?: string;
  infoClass?: string;
  infoIcon?: boolean;
  setShow?: React.Dispatch<React.SetStateAction<boolean>>;
  show?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  /** Called after the built-in "Clear search" button empties a search input. */
  onClear?: () => void;
}

const InputFieldInner = <TFormValues extends FieldValues>(
  {
    onChange,
    placeholder,
    type,
    label,
    labelClassName,
    isRequired,
    icon,
    onIconClick,
    register,
    inputClassName,
    parentClassName,
    inputParentClassName,
    value,
    isDisabled = false,
    name,
    error,
    errorClass,
    multiple,
    accept,
    maxLength,
    iconClassName,
    autoComplete = 'off',
    iconFirst = false,
    iconLast = false,
    lastIconParentClassName,
    lastIconClassName,
    setShow,
    show = false,
    viewPasswordIcon = false,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    infoIcon: _infoIcon = false,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    info: _info,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    infoClass: _infoClass,
    inputRef,
    onBlur,
    onClear,
    ...otherProps
  }: InputFieldProps<TFormValues>,
  forwardedRef: Ref<HTMLDivElement>
) => {
  const inputElementRef = useRef<HTMLInputElement | null>(null);
  // Register without nesting `onChange` in options: RHF reads the value before
  // option onChanges run, so formatters like formatPhoneInput never reach form state.
  const registration = register && name ? register(name) : undefined;

  const handleChange = isDisabled
    ? undefined
    : (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        void registration?.onChange(event);
      };

  const handleBlur: FocusEventHandler<HTMLInputElement> = (event) => {
    onBlur?.(event);
    void registration?.onBlur(event);
  };

  const isSearchInput = type.toLowerCase() === 'search';
  const hasSearchValue = isSearchInput && String(value ?? '').length > 0;

  const clearSearch = () => {
    if (isDisabled) return;
    const element = inputElementRef.current;
    let notified = false;
    if (element) {
      // Clear the real input and let React raise its own change event, so the
      // page's handler and react-hook-form both see a genuine `target`.
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      if (valueSetter) {
        valueSetter.call(element, '');
      } else {
        element.value = '';
      }
      const previousValue = String(value ?? '');
      if (previousValue.length > 0) {
        element.dispatchEvent(new Event('input', { bubbles: true }));
        notified = true;
      }
    }
    if (!notified) {
      const event = {
        target: { value: '', name: registration?.name ?? name ?? '' },
        currentTarget: { value: '' }
      } as unknown as ChangeEvent<HTMLInputElement>;
      onChange?.(event);
      void registration?.onChange(event);
    }
    // Always reset the caller's state explicitly: the list must come back
    // even if the change event above was swallowed (#1009).
    onClear?.();
    element?.focus();
  };

  return (
    <div
      id={name}
      className={clsx('relative', parentClassName)}
      ref={forwardedRef}
    >
      {label && (
        <label className={clsx('fieldLabelRG', labelClassName)}>
          {label}
          {isRequired && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}

      <div className={clsx('relative', inputParentClassName)}>
        <input
          {...otherProps}
          ref={(element) => {
            assignRef(registration?.ref, element);
            assignRef(inputRef, element);
            inputElementRef.current = element;
          }}
          type={type}
          disabled={isDisabled}
          accept={accept}
          multiple={multiple}
          name={registration?.name ?? name}
          className={clsx(
            'inputRG',
            { 'pl-[40px]!': iconFirst },
            { 'pr-[40px]!': iconLast || viewPasswordIcon || hasSearchValue },
            {
              '[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden':
                isSearchInput
            },
            inputClassName,
            {
              'border-red-500! focus:outline-0!': error,
              'opacity-50 cursor-not-allowed': isDisabled
            }
          )}
          placeholder={placeholder}
          value={value}
          autoComplete={autoComplete}
          onChange={handleChange}
          onBlur={handleBlur}
          maxLength={maxLength}
        />

        {icon && (
          <div
            className={clsx(
              'absolute top-1/2 transform -translate-y-1/2 text-muted-foreground',
              onIconClick ? 'cursor-pointer' : 'pointer-events-none',
              { 'left-3': iconFirst },
              { 'right-3': iconLast },
              iconClassName
            )}
            onClick={onIconClick}
          >
            <Icon name={icon} />
          </div>
        )}

        {hasSearchValue && (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute right-3 top-1/2 z-10 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
            onClick={clearSearch}
          >
            <Icon name="clear" className="size-3.5" />
          </button>
        )}

        {viewPasswordIcon && (
          <div
            className={clsx(
              'absolute right-3 top-2/4 -translate-y-2/4 text-muted-foreground cursor-pointer',
              lastIconParentClassName
            )}
            onClick={setShow ? () => setShow((prev) => !prev) : undefined}
          >
            <Icon
              name={show ? 'eyeOff' : 'eye'}
              strokeWidth="2"
              className={clsx('size-5 stroke-grey500', lastIconClassName)}
            />
          </div>
        )}
      </div>
      {error && (
        <p className={clsx('text-xs text-red-500 mt-1.5', errorClass)}>
          {error}
        </p>
      )}
    </div>
  );
};

export const InputField = forwardRef(InputFieldInner) as <
  TFormValues extends FieldValues = FieldValues
>(
  props: InputFieldProps<TFormValues> & { ref?: Ref<HTMLDivElement> }
) => React.ReactElement;
export default InputField;
