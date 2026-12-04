import DspChatAvatar from '@features/Caregiver/Messages/components/DspChatAvatar';

import {
  chatSelectRowClassName,
  splitDisplayName
} from '../utils/chatModalStyles';

import ChatSelectionCheckbox from './ChatSelectionCheckbox';

type ChatUserSelectRowProps = {
  name: string;
  role: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  isSelected: boolean;
  onClick: () => void;
};

const ChatUserSelectRow = ({
  name,
  role,
  email,
  firstName,
  lastName,
  isSelected,
  onClick
}: ChatUserSelectRowProps) => {
  const resolvedName = splitDisplayName(name);
  const avatarFirstName = firstName ?? (resolvedName.firstName || name);
  const avatarLastName = lastName ?? resolvedName.lastName;

  return (
    <button
      type="button"
      onClick={onClick}
      className={chatSelectRowClassName(isSelected)}
    >
      <DspChatAvatar
        firstName={avatarFirstName}
        lastName={avatarLastName}
        variant="counterparty"
        size="md"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{name}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          <span className="text-dsp-link dark:text-dsp-cta">{role}</span>
          {email ? <span> · {email}</span> : null}
        </p>
      </div>
      <ChatSelectionCheckbox checked={isSelected} />
    </button>
  );
};

export default ChatUserSelectRow;
