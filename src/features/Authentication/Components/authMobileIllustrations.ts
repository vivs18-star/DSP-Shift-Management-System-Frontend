import ForgotPasswordIllustration from '@/assets/images/auth/mobile/forgot-password.png';
import PasswordUpdatedIllustration from '@/assets/images/auth/mobile/password-updated.png';
import ResetPasswordIllustration from '@/assets/images/auth/mobile/reset-password.png';
import VerificationCodeIllustration from '@/assets/images/auth/mobile/verification-code.png';
import VerifyingAccessIllustration from '@/assets/images/auth/mobile/verifying-access.png';

import type { AuthVisualVariant } from './AuthVisualLayout';

export type AuthMobileIllustrationVariant = AuthVisualVariant | 'verifying';

type AuthMobileIllustrationConfig = {
  src: string;
  frameClassName: string;
  imageClassName: string;
};

const mobileIllustrationBaseClassName =
  'absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain object-center';

export const authMobileIllustrations: Partial<
  Record<AuthMobileIllustrationVariant, AuthMobileIllustrationConfig>
> = {
  forgot: {
    src: ForgotPasswordIllustration,
    frameClassName:
      'relative h-[174px] w-[208px] max-w-full shrink-0 overflow-hidden shadow-[0_0_60px_rgba(25,96,70,0.37)]',
    imageClassName: `${mobileIllustrationBaseClassName} h-[150%] w-[150%]`
  },
  verification: {
    src: VerificationCodeIllustration,
    frameClassName:
      'relative h-[218px] w-[208px] max-w-full shrink-0 overflow-hidden shadow-[0_0_74px_rgba(25,96,70,0.37)]',
    imageClassName: `${mobileIllustrationBaseClassName} h-[145%] w-[145%]`
  },
  reset: {
    src: ResetPasswordIllustration,
    frameClassName:
      'relative h-[232px] w-[208px] max-w-full shrink-0 overflow-hidden shadow-[0_0_68px_rgba(25,96,70,0.37)]',
    imageClassName: `${mobileIllustrationBaseClassName} h-[155%] w-[155%]`
  },
  success: {
    src: PasswordUpdatedIllustration,
    frameClassName:
      'relative h-[202px] w-[208px] max-w-full shrink-0 overflow-hidden shadow-[0_0_40px_rgba(25,96,70,0.37)]',
    imageClassName: `${mobileIllustrationBaseClassName} h-[130%] w-[130%]`
  },
  verifying: {
    src: VerifyingAccessIllustration,
    frameClassName:
      'relative h-[212px] w-[208px] max-w-full shrink-0 overflow-hidden shadow-[0_0_53px_rgba(25,96,70,0.37)]',
    imageClassName: `${mobileIllustrationBaseClassName} h-[125%] w-[125%]`
  }
};
