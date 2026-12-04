import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import clsx from 'clsx';

const confirmationModalShellBaseClassName = dspMessagesTokens.newMessageModal;

const confirmationModalInteractiveClassName =
  '[&_a]:cursor-pointer [&_[role=button]]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer [&_label[for]]:cursor-pointer';

export const confirmationModalShellClassName = clsx(
  confirmationModalShellBaseClassName,
  confirmationModalInteractiveClassName,
  'flex w-full! max-w-[420px]! flex-col border! border-success700! shadow-newMessageShadow dark:border-base100!'
);

export const confirmationModalOverlayClassName = 'z-[110] p-2 sm:p-4';

export const confirmationModalBodyClassName =
  'flex-auto overflow-hidden! px-6 py-6! md:px-6!';

export const confirmationModalFooterClassName =
  'shrink-0 border-t border-border bg-card px-5 py-4 dark:bg-background';

export const confirmationModalFooterInnerClassName =
  '!border-t-0 !py-0 flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3';

export const confirmationModalCancelButtonClassName = clsx(
  dspMessagesTokens.newMessageSecondaryButton,
  'h-10! w-full cursor-pointer sm:w-auto'
);

export const confirmationModalConfirmDangerClassName =
  'inline-flex h-10 w-full min-w-[120px] cursor-pointer items-center justify-center rounded-lg border border-red bg-red px-4 text-sm font-medium text-white transition-colors hover:bg-red/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto';

export const confirmationModalConfirmPrimaryClassName =
  'inline-flex h-10 w-full min-w-[120px] cursor-pointer items-center justify-center rounded-lg border border-dsp-cta bg-dsp-cta px-4 text-sm font-medium text-on-brand transition-colors hover:bg-dsp-cta/90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto';

export const confirmationModalIconWrapClassName =
  'flex h-14 w-14 shrink-0 items-center justify-center rounded-full';
