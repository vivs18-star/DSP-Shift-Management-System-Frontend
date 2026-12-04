import Image from '@lib/Common/Image';
import clsx from 'clsx';

import {
  dspChatAvatarSizes,
  dspMessagesTokens
} from '../utils/dspMessagesTokens';

export type DspChatAvatarVariant = 'counterparty' | 'self';
export type DspChatAvatarSize = keyof typeof dspChatAvatarSizes;

type DspChatAvatarProps = {
  firstName?: string;
  lastName?: string;
  imgPath?: string;
  variant: DspChatAvatarVariant;
  size?: DspChatAvatarSize;
  className?: string;
};

const getInitials = (firstName?: string, lastName?: string) => {
  const initials =
    `${firstName?.charAt(0) ?? ''}${lastName?.charAt(0) ?? ''}`.toUpperCase();
  return initials || '?';
};

const DspChatAvatar = ({
  firstName,
  lastName,
  imgPath,
  variant,
  size = 'md',
  className
}: DspChatAvatarProps) => {
  const sizeClass = dspChatAvatarSizes[size];
  const hasImage = Boolean(imgPath?.trim());

  if (hasImage) {
    return (
      <Image
        imgPath={imgPath!}
        firstName={firstName}
        lastName={lastName}
        className={clsx(
          sizeClass.box,
          'shrink-0 overflow-hidden rounded-full',
          className
        )}
        imageClassName="object-cover"
        initialClassName={clsx(
          sizeClass.text,
          variant === 'counterparty'
            ? dspMessagesTokens.avatarCounterparty
            : dspMessagesTokens.avatarSelf
        )}
      />
    );
  }

  return (
    <div
      className={clsx(
        sizeClass.box,
        'flex shrink-0 items-center justify-center rounded-full',
        variant === 'counterparty'
          ? dspMessagesTokens.avatarCounterparty
          : dspMessagesTokens.avatarSelf,
        sizeClass.text,
        className
      )}
      aria-hidden
    >
      {getInitials(firstName, lastName)}
    </div>
  );
};

export default DspChatAvatar;
