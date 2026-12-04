/** Theme-aware Figma-aligned tokens for the DSP Messages screen. */
export const dspMessagesTokens = {
  composerFooter: 'mt-[10px] lg:mt-[16px] flex-none',
  composerBar:
    'flex w-full items-center gap-2 rounded-xl border border-border bg-card px-3 dark:bg-card dark:pt-[4px] dark:pb-[3px]',
  composerInput: 'flex w-full',
  composerText:
    'py-0! px-0! min-h-[40px]! resize-none border-transparent! placeholder:text-grey300! placeholder:opacity-100! pt-[9px]! md:pt-[8px]! dark:md:pt-[10px]! dark:pl-[8px]! dark:border-border!',
  composerIcon:
    'cursor-pointer text-muted-foreground transition-colors hover:text-foreground dark:text-white dark:hover:text-white/80',
  composerSend:
    'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[3px] bg-dsp-cta transition-colors hover:bg-dsp-cta/90 disabled:cursor-not-allowed disabled:opacity-50',
  outgoingBubble: 'bg-dsp-brand text-white rounded-br-md',
  incomingBubble: 'bg-brand100 text-[#ffffff]',
  messagesArea: '',
  connectionBanner:
    'text-[14px] text-grey500 py-[10px] px-[16px] rounded-[6px] bg-white mb-[10px] lg:mb-[16px] dark:bg-brand500',
  conversationRowActive:
    'border border-mediumDarkBorder border-l-[2px] border-l-success700 dark:bg-surface dark:border-t-transparent dark:border-r-transparent dark:border-b-transparent dark:border-l-success700',
  conversationRowIdle:
    'border border-mediumDarkBorder dark:bg-surface dark:border-t-transparent dark:border-r-transparent dark:border-b-transparent dark:border-l-transparent',
  conversationSearchToggle:
    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground',
  avatarCounterparty:
    'flex items-center justify-center rounded-full bg-white text-[#101828]',
  avatarSelf:
    'flex items-center justify-center rounded-full bg-primary! text-[#ffffff]! text-[12px]',
  loaderOverlay: 'bg-background/75 dark:bg-card/70',
  loaderSpinner:
    'animate-spin rounded-full border-border border-b-transparent border-t-dsp-cta dark:border-t-dsp-link',
  dateSeparatorWrap: 'flex justify-center py-4',
  dateSeparatorPill:
    'inline-flex items-center justify-center rounded-[100px] bg-peach-50 px-4 py-1 text-[10px] font-normal leading-normal text-grey500 dark:bg-base500',
  bubbleTimeOutgoing:
    'mt-1 block text-right text-[10px] font-normal leading-none text-[#ffffff]',
  bubbleTimeIncoming:
    'mt-1 block text-right text-[10px] font-normal leading-none text-[#ffffff]',
  scrollContainer: 'scrollbar-dsp overflow-x-hidden [scrollbar-gutter:stable]',
  newMessageModal:
    'border border-border bg-card sm:rounded-lg dark:bg-background',
  newMessageHeaderIcon:
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-dsp-cta/15 text-dsp-link',
  newMessageHeaderAction:
    'inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-card dark:text-white',
  newMessageCloseButton:
    'flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card transition-colors hover:bg-muted/40 dark:bg-card',
  newMessageSecondaryButton:
    'inline-flex h-10 min-w-[120px] cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted/40 dark:bg-card dark:text-white'
} as const;

export const dspChatAvatarSizes = {
  sm: { box: 'h-8 w-8', text: 'text-[10px] font-medium leading-none' },
  md: { box: 'h-10 w-10', text: 'text-xs font-medium leading-none' },
  lg: { box: 'h-11 w-11', text: 'text-sm font-medium leading-none' }
} as const;

export const dspMessageSpinnerSizes = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-2',
  xl: 'h-16 w-16 border-[5px]'
} as const;
