import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import clsx from 'clsx';

export const chatModalShellClassName = dspMessagesTokens.newMessageModal;

export const chatModalOverlayClassName = 'z-[110] p-2 sm:p-4';

/** Pointer cursor for buttons, links, and clickable rows inside chat UI. */
export const chatInteractiveSurfaceClassName =
  '[&_a]:cursor-pointer [&_[role=button]]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer [&_label[for]]:cursor-pointer';

/** Wider shell for compose step (admin step 2 + DSP new message). */
export const chatComposeModalShellClassName = clsx(
  chatModalShellClassName,
  chatInteractiveSurfaceClassName,
  'flex max-h-[calc(100dvh-2rem)] w-full! flex-col border! border-success700! shadow-newMessageShadow sm:max-w-[824px]! dark:border-base100!'
);

export const chatModalTitleLayoutClassName =
  'relative flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between';

export const chatModalTitleContentClassName =
  'flex min-w-0 flex-1 items-start gap-3 pr-0 sm:pr-0';

export const chatModalHeaderActionsClassName =
  'flex shrink-0 items-center justify-end gap-1.5 sm:gap-2';

export const chatModalFooterLayoutClassName =
  'flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between';

export const chatModalFooterButtonsClassName =
  'flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end sm:gap-3';

export const chatModalPrimaryButtonClassName =
  'h-10! w-full cursor-pointer rounded-lg! border-border! bg-dsp-cta! px-4! text-sm! font-medium! hover:bg-dsp-cta/90! sm:min-w-[120px]! sm:w-auto!';

export const chatModalSecondaryButtonClassName = clsx(
  dspMessagesTokens.newMessageSecondaryButton,
  'w-full cursor-pointer sm:w-auto'
);

export const chatModalAddParticipantsButtonClassName =
  'inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-dsp-cta/50 bg-dsp-cta/10 px-4 text-sm font-medium text-dsp-cta transition-colors hover:border-dsp-cta hover:bg-dsp-cta/15 dark:border-success700/60 dark:bg-success700/10 dark:text-dsp-cta dark:hover:border-success700 dark:hover:bg-success700/15';

/** Pill control for subchat tag action in chat header (Snapshot 1). */
export const chatSubchatTagActionButtonClassName =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-peach-300 bg-peach-50 px-3 text-sm font-semibold text-foreground transition-colors hover:bg-peach-100 dark:border-peach-700/50 dark:bg-peach-900/25 dark:hover:bg-peach-900/40';

export const chatSubchatTagActionIconClassName =
  'icon-wrapper h-4 w-4 shrink-0 text-dsp-cta dark:text-dsp-link';

export const chatSubchatTagsModalShellClassName = clsx(
  chatModalShellClassName,
  chatInteractiveSurfaceClassName,
  'w-full! sm:max-w-[640px]!'
);

export const chatSubchatTagsModalHeaderIconClassName =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-peach-300 bg-peach-50 text-dsp-cta dark:border-peach-700/50 dark:bg-peach-900/30 dark:text-dsp-link';

export const chatSubchatTagsCategoryRowClassName =
  'rounded-xl border border-border bg-card dark:bg-card';

export const chatSubchatTagsCategoryIconClassName =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-peach-300 bg-peach-50 text-dsp-cta dark:border-peach-700/50 dark:bg-peach-900/30 dark:text-dsp-link';

export const chatSubchatTagsCloseButtonClassName =
  'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted';

export const chatModalIconActionClassName = clsx(
  dspMessagesTokens.newMessageHeaderAction,
  'h-10 px-2.5 sm:px-3'
);

export const chatModalIconActionLabelClassName = 'hidden sm:inline';

export const chatModalTitleClassName =
  'border-border bg-card dark:bg-background';

export const chatModalFooterClassName =
  'shrink-0 bg-card px-5 dark:bg-background';

export const chatModalContentClassName = 'overflow-y-auto';

/** Prevent modal body from scrolling; inner user list owns scroll + infinite load. */
export const chatModalBodyClassName =
  'flex min-h-0 flex-1 flex-col overflow-hidden!';

export const chatSelectedUserChipClassName =
  'inline-flex items-center gap-2 rounded-full border border-border bg-dsp-cta/10 px-3 py-1.5';

export const chatSelectedUserChipRemoveClassName =
  'flex cursor-pointer items-center justify-center rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-dsp-cta/15 hover:text-foreground';

export function chatSelectRowClassName(isSelected: boolean): string {
  return clsx(
    'flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors',
    isSelected
      ? 'bg-dsp-cta/10 dark:bg-dsp-cta/15'
      : 'hover:bg-muted/40 dark:hover:bg-muted/20'
  );
}

export function chatSelectionCheckboxClassName(
  checked: boolean,
  className?: string
): string {
  return clsx(
    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
    checked
      ? 'border-dsp-cta bg-dsp-cta dark:border-success700 dark:bg-success700'
      : 'border-dsp-cta/55 bg-transparent dark:border-success700/65',
    className
  );
}

export const chatModalScrollableClassName =
  'scrollbar-dsp overflow-y-auto [scrollbar-gutter:stable]';

export const chatUserListContainerClassName = clsx(
  chatModalScrollableClassName,
  'min-h-[160px] flex-1 scroll-pb-3 rounded-xl border border-border bg-card shadow-sm sm:min-h-[200px] dark:bg-surface/40',
  dspMessagesTokens.scrollContainer
);

export const chatUserListModalBodyClassName =
  'flex min-h-0 flex-1 flex-col gap-4 overflow-hidden';

/** Compact shell for nested participant picker modals. */
export const chatParticipantPickerModalShellClassName = clsx(
  chatModalShellClassName,
  chatInteractiveSurfaceClassName,
  'flex max-h-[min(72vh,580px)] w-full! flex-col border! border-success700! shadow-newMessageShadow sm:max-w-[520px]! dark:border-base100!'
);

export const chatParticipantPickerBodyClassName =
  'flex min-h-0 flex-col gap-3 overflow-hidden';

export const chatParticipantPickerListClassName = clsx(
  chatUserListContainerClassName,
  'max-h-[min(36vh,280px)]! min-h-[120px]! flex-none! sm:min-h-[140px]!'
);

export const chatParticipantPickerFooterClassName =
  'shrink-0 bg-card px-5 dark:bg-background';

export function splitDisplayName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' ')
  };
}
