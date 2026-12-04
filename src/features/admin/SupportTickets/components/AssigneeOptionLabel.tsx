import { OptionProps, components as reactSelectComponents } from 'react-select';

import {
  getAssigneeRoleChipClass,
  getAssigneeRoleLabel,
  type SupportTicketAssigneeOption
} from '../utils/assignee';
import { supportTicketRoleChipInheritClass } from '../utils/ui';

import { SupportTicketAvatar } from './SupportTicketUserChip';

type AssigneeOptionLabelProps = {
  option: SupportTicketAssigneeOption;
  showRoleChip?: boolean;
  /**
   * Set on rows the select highlights. Role accents and the avatar tint are
   * unreadable against those backgrounds, so both fall back to the row color.
   */
  inheritColors?: boolean;
};

export const AssigneeOptionLabel = ({
  option,
  showRoleChip = true,
  inheritColors = false
}: AssigneeOptionLabelProps) => {
  const roleLabel = getAssigneeRoleLabel(option.roleName, option.roleSlug);

  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <SupportTicketAvatar
          name={option.label}
          variant={inheritColors ? 'inherit' : 'accent'}
        />
        <span className="truncate text-current">{option.label}</span>
      </span>
      {showRoleChip && roleLabel ? (
        <span
          className={
            inheritColors
              ? supportTicketRoleChipInheritClass
              : `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${getAssigneeRoleChipClass(option.roleSlug)}`
          }
        >
          {roleLabel}
        </span>
      ) : null}
    </div>
  );
};

/**
 * Menu row for assignee selects. The selected row is filled with `--primary`,
 * so it renders the label in inherit mode to keep the initials, name, and role
 * chip readable against it.
 */
export const AssigneeSelectOption = (
  props: OptionProps<SupportTicketAssigneeOption, false>
) => (
  <reactSelectComponents.Option {...props}>
    <AssigneeOptionLabel option={props.data} inheritColors={props.isSelected} />
  </reactSelectComponents.Option>
);
