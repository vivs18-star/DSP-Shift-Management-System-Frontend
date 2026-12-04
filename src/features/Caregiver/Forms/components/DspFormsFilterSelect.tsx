import Select, {
  type DefaultStylesConfig,
  type OptionTypeGlobal
} from '@lib/Common/Select';

import {
  dspFormsFilterSelectStyles,
  dspFormsTokens
} from '../utils/dspFormsTokens';

import type { IconNameType } from '@lib/Common/Icon';

interface DspFormsFilterSelectProps {
  label: string;
  options: OptionTypeGlobal[];
  value: OptionTypeGlobal | null;
  onChange: (value: OptionTypeGlobal) => void;
  placeholder: string;
  styles?: DefaultStylesConfig<OptionTypeGlobal>;
  leftIcon?: IconNameType;
}

const DspFormsFilterSelect = ({
  label,
  options,
  value,
  onChange,
  placeholder,
  styles = dspFormsFilterSelectStyles,
  leftIcon
}: DspFormsFilterSelectProps) => (
  <div>
    <span className={dspFormsTokens.filterLabel}>{label}</span>
    <Select
      options={options}
      value={value}
      onChange={(selected) => {
        if (selected) onChange(selected as OptionTypeGlobal);
      }}
      placeholder={placeholder}
      isSearchable={false}
      className="rounded-lg!"
      parentClassName={`!gap-0 w-full ${dspFormsTokens.filterSelectWrap}`}
      StylesConfig={styles}
      portalRootId={true}
      leftIcon={leftIcon}
      leftIconClassname="ml-2 h-4 w-4 shrink-0 text-muted-foreground"
    />
  </div>
);

export default DspFormsFilterSelect;
