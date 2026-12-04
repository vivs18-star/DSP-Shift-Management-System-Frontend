import Select, {
  type DefaultStylesConfig,
  type OptionTypeGlobal
} from '@lib/Common/Select';

import {
  actionCenterFilterSelectStyles,
  actionCenterTokens
} from '../utils/actionCenterTokens';

interface ActionCenterFilterSelectProps {
  label: string;
  options: OptionTypeGlobal[];
  value: OptionTypeGlobal;
  onChange: (value: OptionTypeGlobal) => void;
  placeholder: string;
  styles?: DefaultStylesConfig<OptionTypeGlobal>;
}

const ActionCenterFilterSelect = ({
  label,
  options,
  value,
  onChange,
  placeholder,
  styles = actionCenterFilterSelectStyles
}: ActionCenterFilterSelectProps) => (
  <div>
    <span className="fieldLabelRG">{label}</span>
    <Select
      options={options}
      value={value}
      onChange={(selected) => {
        if (selected) onChange(selected as OptionTypeGlobal);
      }}
      placeholder={placeholder}
      isSearchable={false}
      className="rounded-lg!"
      parentClassName={`!gap-0 w-full ${actionCenterTokens.filterSelectWrap}`}
      StylesConfig={styles}
    />
  </div>
);

export default ActionCenterFilterSelect;
