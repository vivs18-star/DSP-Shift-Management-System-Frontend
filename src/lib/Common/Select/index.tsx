import React, {
  type JSX,
  forwardRef,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import clsx from 'clsx';
import {
  type Control,
  Controller,
  type FieldValues,
  type Path
} from 'react-hook-form';
import ReactSelect, {
  type GroupBase,
  type SelectInstance,
  type StylesConfig,
  components as defaultComponents,
  type OnChangeValue,
  type ActionMeta,
  type PropsValue
} from 'react-select';
import CreatableSelect from 'react-select/creatable';

// import type { Appointment } from '@/lib/Common/Calender/types';
import Icon, { type IconNameType } from '@/lib/Common/Icon';
import SectionLoader from '@/lib/Common/Loader/Spinner';
// import MultiSelectValueContainer from '@/lib/Common/MultiSelectValueContainer';
import CustomAsyncSelect from '@/lib/Common/Select/CustomAsyncSelect';

export type OptionTypeGlobal = { label?: string; value: string };

export type SelectGroup = GroupBase<OptionTypeGlobal>;
export type DefaultStylesConfig<OptionType> = StylesConfig<
  OptionType,
  boolean,
  GroupBase<OptionType>
>;
export interface Appointment {
  id: string;
  status: string;
  created_at: string;
  client: {
    id: string;
    user: {
      profile_image: string;
      first_name: string;
      last_name: string;
    };
  };
  therapist?: {
    id: string;
  };
  therapy_type: {
    name: string;
    id: string;
  };
  slot: {
    id: string;
    start_time: string;
    end_time: string;
  };
  payment_method?: string | null;
  video_room_name: string;
}
export type SelectOption = {
  value: string | number;
  label: string;
  disabled?: boolean;
  icon?: IconNameType;
  data?: Appointment;
};

export interface ExtraSelectProps {
  leftIcon?: IconNameType;
  leftIconClassname?: string;
  locationSelectAllLabel?: string;
  locationNoMatchingLabel?: string;
  /** Passed to location multi-select menu (CountyMenuList). */
  serverSideSearch?: boolean;
  isLoadingMore?: boolean;
}

export interface SelectProps<
  TFieldValues extends FieldValues,
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>
  extends
    React.ComponentProps<typeof ReactSelect<Option, IsMulti, Group>>,
    ExtraSelectProps {
  label?: string;
  parentClassName?: string;
  labelClassName?: string;
  error?: string;
  isRequired?: boolean;
  isCreatable?: boolean;
  isMenuIsOpen?: boolean;
  StylesConfig?: StylesConfig<Option, IsMulti, Group>;
  errorClass?: string;
  portalRootId?: string | true;
  control?: Control<TFieldValues>;
  name?: Path<TFieldValues>;
  leftIcon?: IconNameType;
  maxSelectedToShow?: number;
}

const CustomIconControl = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: React.ComponentProps<
    typeof defaultComponents.Control<Option, IsMulti, Group>
  >
) => {
  const { leftIcon, leftIconClassname } = props.selectProps as ExtraSelectProps;

  return (
    <defaultComponents.Control {...props}>
      {leftIcon && (
        <Icon
          name={leftIcon}
          className={clsx('fieldInfoIcon', leftIconClassname)}
        />
      )}
      {props.children}
    </defaultComponents.Control>
  );
};

const CustomDropdownIndicator = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: React.ComponentProps<
    typeof defaultComponents.DropdownIndicator<Option, IsMulti, Group>
  >
) => {
  return (
    <defaultComponents.DropdownIndicator {...props}>
      <Icon
        name="chevronDown"
        strokeWidth="2"
        className="downArrow size-[20px] stroke-grey300"
      />
    </defaultComponents.DropdownIndicator>
  );
};

const CustomValueContainer = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: React.ComponentProps<
    typeof defaultComponents.ValueContainer<Option, IsMulti, Group>
  >
) => {
  const { children, ...rest } = props;

  return (
    <defaultComponents.ValueContainer {...rest}>
      <div className="flex-1 flex items-center min-h-0">{children}</div>
    </defaultComponents.ValueContainer>
  );
};

export const Select = forwardRef(
  <
    TFieldValues extends FieldValues,
    Option,
    IsMulti extends boolean,
    Group extends GroupBase<Option>
  >(
    {
      label = '',
      placeholder,
      parentClassName = '',
      labelClassName = '',
      error = '',
      components,
      isRequired = false,
      options = [],
      className,
      onChange,
      onMenuOpen,
      name,
      value,
      isCreatable = false,
      isDisabled = false,
      isClearable = false,
      isSearchable = true,
      isMenuIsOpen,
      StylesConfig: stylesConfigProp,
      onMenuScrollToBottom,
      onMenuClose,
      onInputChange,
      isLoading,
      errorClass,
      filterOption,
      portalRootId,
      getOptionLabel,
      formatOptionLabel,
      menuPlacement,
      control,
      isMulti,
      classNamePrefix = 'selectBoxRG',
      ...otherProps
    }: SelectProps<TFieldValues, Option, IsMulti, Group>,
    ref: React.LegacyRef<SelectInstance<Option, IsMulti, Group>>
  ) => {
    const customFilterOption = (
      option: { label?: string; value: unknown },
      rawInput: string
    ): boolean => {
      if (!rawInput) return true;
      const label = option.label ?? '';
      if (typeof label !== 'string') return false;
      return label.toLowerCase().includes(rawInput.toLowerCase());
    };

    const mergedComponents = {
      Control: CustomIconControl,
      DropdownIndicator: CustomDropdownIndicator,
      ValueContainer: CustomValueContainer,
      ...components
    };

    const customStyles: StylesConfig<Option, IsMulti, Group> = {
      singleValue: (base, state) => ({
        ...base,
        color: 'var(--foreground)',
        textOverflow: 'ellipsis',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        fontSize: '16px',
        ...(stylesConfigProp?.singleValue
          ? stylesConfigProp.singleValue(base, state)
          : {})
      }),
      control: (base, state) => ({
        ...base,
        height: isMulti ? undefined : '50px',
        minHeight: '50px',
        background: 'var(--input-background)',
        border: error
          ? '1px solid var(--destructive)'
          : '1px solid var(--border)',
        borderColor: error ? 'var(--destructive)' : 'var(--border)',
        borderRadius: '14px',
        '&:hover': {
          borderColor: error ? 'var(--destructive)' : 'var(--border)'
        },
        outline: error
          ? '1px solid transparent'
          : state.isFocused
            ? '1px solid var(--primary)'
            : '1px solid transparent',
        boxShadow: 'none !important',
        ...(isDisabled
          ? { opacity: '0.5', cursor: 'not-allowed', pointerEvents: 'auto' }
          : { cursor: 'pointer' }),
        ...(stylesConfigProp?.control
          ? stylesConfigProp.control(base, state)
          : {})
      }),
      placeholder: (base, state) => ({
        ...base,
        color: 'var(--muted-foreground)',
        ...(stylesConfigProp?.placeholder
          ? stylesConfigProp.placeholder(base, state)
          : {})
      }),
      valueContainer: (base) => ({
        ...base,
        display: 'flex',
        alignItems: 'center',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        padding: isMulti ? '8px' : '2px 8px',
        '& > div': {
          flexWrap: isMulti ? 'wrap' : 'nowrap'
        }
      }),
      input: (base, state) => ({
        ...base,
        color: 'var(--foreground)',
        ...(stylesConfigProp?.input ? stylesConfigProp.input(base, state) : {})
      }),
      indicatorSeparator: (base) => ({ ...base, display: 'none' }),
      dropdownIndicator: (base, state) => ({
        ...base,
        color: 'var(--foreground)',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        '&:hover': { color: 'var(--foreground)' },
        transform: state.selectProps.menuIsOpen
          ? 'rotate(0deg)'
          : 'rotate(0deg)',
        transition: 'transform 0.3s ease-in-out',
        paddingRight: '12px',
        ...(stylesConfigProp?.dropdownIndicator
          ? stylesConfigProp.dropdownIndicator(base, state)
          : {})
      }),
      clearIndicator: (base, state) => ({
        ...base,
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        ...(stylesConfigProp?.clearIndicator
          ? stylesConfigProp.clearIndicator(base, state)
          : {})
      }),
      menu: (base, state) => ({
        ...base,
        padding: '0px',
        overflow: 'hidden',
        borderRadius: '10px',
        background: 'var(--card)',
        border: '1px solid var(--border)',
        boxShadow: '0px 0px 24px 0px #0000003F',
        ...(stylesConfigProp?.menu ? stylesConfigProp.menu(base, state) : {})
      }),
      menuList: (base, state) => ({
        ...base,
        padding: '0px',
        background: 'var(--card)',
        '&::-webkit-scrollbar': {
          display: 'none'
        },
        ...(stylesConfigProp?.menuList
          ? stylesConfigProp.menuList(base, state)
          : {})
      }),
      option: (base, state) => ({
        ...base,
        background: state.isSelected
          ? 'var(--primary)'
          : state.isFocused
            ? 'var(--muted)'
            : 'var(--card)',
        color: state.isDisabled
          ? 'var(--muted-foreground)'
          : state.isSelected
            ? 'var(--primary-foreground)'
            : 'var(--foreground)',
        cursor: state.isDisabled ? 'not-allowed' : 'pointer',
        '&:hover': {
          background: state.isDisabled
            ? undefined
            : state.isSelected
              ? 'var(--primary)'
              : 'var(--muted)',
          color: state.isDisabled
            ? 'var(--muted-foreground)'
            : state.isSelected
              ? 'var(--primary-foreground)'
              : 'var(--foreground)'
        },
        padding: '12px 16px',
        fontSize: '16px',
        ...(stylesConfigProp?.option
          ? stylesConfigProp.option(base, state)
          : {})
      }),
      noOptionsMessage: (base) => ({
        ...base,
        color: 'var(--muted-foreground)',
        background: 'var(--card)'
      }),
      multiValue: (base, state) => ({
        ...base,
        background: 'var(--muted) !important',
        color: 'var(--foreground)',
        borderRadius: '6px',
        ...(stylesConfigProp?.multiValue
          ? stylesConfigProp.multiValue(base, state)
          : {})
      }),
      multiValueLabel: (base, state) => ({
        ...base,
        color: 'var(--foreground)',
        ...(stylesConfigProp?.multiValueLabel
          ? stylesConfigProp.multiValueLabel(base, state)
          : {})
      }),
      multiValueRemove: (base, state) => ({
        ...base,
        background: 'transparent !important',
        color: 'var(--muted-foreground) !important',
        cursor: 'pointer',
        '&:hover': {
          background: 'var(--destructive) !important',
          color: 'var(--destructive-foreground) !important'
        },
        ...(stylesConfigProp?.multiValueRemove
          ? stylesConfigProp.multiValueRemove(base, state)
          : {})
      }),
      loadingIndicator: (base, state) => ({
        ...base,
        ...(stylesConfigProp?.loadingIndicator
          ? stylesConfigProp.loadingIndicator(base, state)
          : {})
      }),
      menuPortal: (base, state) => ({
        ...base,
        zIndex: 10100,
        ...(stylesConfigProp?.menuPortal
          ? stylesConfigProp.menuPortal(base, state)
          : {})
      })
    };

    const selectWrapperRef = useRef<HTMLDivElement>(null);

    const [menuPortalTarget, setMenuPortalTarget] = useState<
      HTMLElement | undefined
    >(() => (portalRootId ? document.body : undefined));

    useLayoutEffect(() => {
      if (portalRootId) {
        setMenuPortalTarget(document.body);
        return;
      }
      const inModal = selectWrapperRef.current?.closest(
        '#modal-root, [id$="-modal"], [id*="modal-root"]'
      );
      setMenuPortalTarget(inModal ? document.body : undefined);
    }, [portalRootId]);

    const commonProps = {
      getOptionLabel,
      formatOptionLabel,
      placeholder,
      isLoading,
      loadingMessage: () => (
        <SectionLoader className="relative h-6" size="h-5 w-5 border-3px!" />
      ),
      styles: customStyles,
      options,
      name,
      filterOption: filterOption || customFilterOption,
      menuPlacement: menuPlacement || 'auto',
      onMenuClose,
      onMenuOpen,
      onMenuScrollToBottom,
      onInputChange,
      ref,
      components: mergedComponents,
      isDisabled,
      isClearable,
      isSearchable,
      menuIsOpen: isMenuIsOpen,
      className,
      menuPosition: menuPortalTarget
        ? ('fixed' as const)
        : ('absolute' as const),
      menuPortalTarget,
      onChange,
      value,
      isMulti,
      ...otherProps
    };

    return (
      <div
        ref={selectWrapperRef}
        id={name}
        className={clsx('relative', parentClassName)}
      >
        {label && (
          <label className={clsx('fieldLabelRG', labelClassName)}>
            {label}
            {isRequired && <span className="text-red-500 font-medium">*</span>}
          </label>
        )}
        <div className={clsx('w-full')} ref={ref as React.Ref<HTMLDivElement>}>
          {!isCreatable ? (
            <>
              {name && control ? (
                <Controller
                  name={name}
                  control={control}
                  render={({ field }) => {
                    return (
                      <ReactSelect
                        {...commonProps}
                        onChange={(val, actionMeta) => {
                          field.onChange(val);
                          onChange?.(val, actionMeta);
                        }}
                        value={field.value}
                        closeMenuOnSelect={isMulti ? false : true}
                        menuIsOpen={isMenuIsOpen}
                        classNamePrefix={classNamePrefix}
                        onBlur={() => {
                          field.onBlur();
                        }}
                      />
                    );
                  }}
                />
              ) : (
                <ReactSelect
                  {...commonProps}
                  closeMenuOnSelect={isMulti ? false : true}
                  menuIsOpen={isMenuIsOpen}
                  classNamePrefix={classNamePrefix}
                />
              )}
            </>
          ) : (
            // <CreatableSelect
            //   placeholder={placeholder}
            //   styles={customStyles}
            //   options={options}
            //   onMenuOpen={() => {
            //     setIsMenuOpen(true);
            //     onMenuOpen?.();
            //   }}
            //   onMenuClose={() => {
            //     setIsMenuOpen(false);
            //     onMenuClose?.();
            //   }}
            //   components={mergedComponents}
            //   ref={ref}
            //   onChange={onChange}
            //   value={value}
            //   className={className}
            //   isDisabled={isDisabled}
            //   isClearable={isClearable}
            //   menuIsOpen={isMenuOpen}
            //   menuPortalTarget={getPortalTarget()}
            //   closeMenuOnSelect={isMulti ? false : true}
            //   onBlur={() => {
            //     setIsMenuOpen(false);
            //   }}
            //   {...otherProps}
            // />
            <Controller
              name={name as Path<TFieldValues>}
              control={control}
              render={({
                field: { onChange: fieldOnChange, value, ref, onBlur }
              }) => {
                const selectedOption = options?.find(
                  (opt) =>
                    (opt as { value: unknown }).value === value ||
                    (opt as { label: unknown }).label === value
                );
                const currentValue =
                  selectedOption ||
                  (value
                    ? { label: value as string, value: value as string }
                    : null);

                return (
                  <CreatableSelect
                    ref={ref}
                    options={options}
                    isClearable={isClearable}
                    isMulti={isMulti}
                    isLoading={isLoading}
                    value={currentValue as PropsValue<Option>}
                    onChange={(val, actionMeta) => {
                      fieldOnChange(
                        (val as { value: string } | null)?.value || ''
                      );
                      if (onChange) {
                        onChange(
                          val as OnChangeValue<Option, IsMulti>,
                          actionMeta as ActionMeta<Option>
                        );
                      }
                    }}
                    onBlur={onBlur}
                    placeholder={placeholder}
                    classNamePrefix="selectBoxRG"
                    styles={customStyles}
                    {...otherProps}
                  />
                );
              }}
            />
          )}
          {error && (
            <p className={`text-red-500 text-xs mt-1.5 ${errorClass}`}>
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }
) as <
  TFieldValues extends FieldValues,
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: SelectProps<TFieldValues, Option, IsMulti, Group>
) => JSX.Element;

export default Select;

export { CustomAsyncSelect };
