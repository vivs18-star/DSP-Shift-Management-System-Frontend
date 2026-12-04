import Icon from '@/lib/Common/Icon';

import { chatSelectionCheckboxClassName } from '../utils/chatModalStyles';

type ChatSelectionCheckboxProps = {
  checked: boolean;
  className?: string;
};

const ChatSelectionCheckbox = ({
  checked,
  className
}: ChatSelectionCheckboxProps) => (
  <span
    className={chatSelectionCheckboxClassName(checked, className)}
    aria-hidden
  >
    {checked ? (
      <Icon name="validcheck" className="icon-wrapper h-3 w-3 text-white" />
    ) : null}
  </span>
);

export default ChatSelectionCheckbox;
