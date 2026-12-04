import type { CSSProperties } from 'react';

export const AUTH_PRIMARY_BUTTON_COLOR = '#ff9966';
export const AUTH_MOBILE_PRIMARY_BUTTON_COLOR = '#ff9966';

export const authPrimaryButtonStyle: CSSProperties = {
  backgroundImage: 'none'
};

export const authPrimaryButtonBaseClassName =
  '!text-on-brand font-semibold text-[13px]! lg:text-[15px]! !border-dsp-cta !bg-dsp-cta transition-all duration-200 ease-out hover:!border-primarylight hover:!bg-primarylight motion-reduce:transition-none';

export const authPrimaryButtonClassName = `${authPrimaryButtonBaseClassName} py-0! h-[38px]! md:h-[42px]! lg:h-[51px]! w-full rounded-8px`;
