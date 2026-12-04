import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

export type ToastType =
  | 'SUCCESS'
  | 'SAVED_ON_DEVICE'
  | 'ERROR'
  | 'INFO'
  | 'WARNING';

interface CustomToastProps {
  message: string;
  type: ToastType;
  closeToast?: () => void;
}

const toastConfig: Record<
  ToastType,
  {
    icon: ReactNode;
    bgClass: string;
    accentColor: string;
    iconBg: string;
    iconColor: string;
    titleColor: string;
    titleKey: string;
  }
> = {
  SUCCESS: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM8 15L3 10L4.41 8.59L8 12.17L15.59 4.58L17 6L8 15Z"
          fill="currentColor"
        />
      </svg>
    ),
    bgClass: 'rg-toast--success',
    accentColor: '#00A63E', // greendarked
    iconBg: '#DCFCE7', // Green-100
    iconColor: '#008236', // Green-500
    // titleColor: '#065F46',
    titleColor: '#008236',
    titleKey: 'toast.success'
  },
  /** Offline / local persist — visually distinct from a server submit. */
  SAVED_ON_DEVICE: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M5 2C3.9 2 3 2.9 3 4V16C3 17.1 3.9 18 5 18H15C16.1 18 17 17.1 17 16V7.8L12.2 3H5ZM5 4H11V8H15V16H5V4ZM9 10C7.9 10 7 10.9 7 12C7 13.1 7.9 14 9 14H11C12.1 14 13 13.1 13 12C13 10.9 12.1 10 11 10H9Z"
          fill="currentColor"
        />
      </svg>
    ),
    bgClass: 'rg-toast--saved-on-device',
    accentColor: '#2F6F6D',
    iconBg: '#E6F2F1',
    iconColor: '#2F6F6D',
    titleColor: '#2F6F6D',
    titleKey: 'toast.savedOnDevice'
  },
  ERROR: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M14.3 5.71a1 1 0 0 0-1.41 0L10 8.59 7.11 5.7A1 1 0 1 0 5.7 7.11L8.59 10l-2.89 2.89a1 1 0 1 0 1.41 1.41L10 11.41l2.89 2.89a1 1 0 0 0 1.41-1.41L11.41 10l2.89-2.89a1 1 0 0 0 0-1.4Z"
          fill="currentColor"
        />
        <path
          d="M10 0C4.48 0 0 4.48 0 10s4.48 10 10 10 10-4.48 10-10S15.52 0 10 0Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z"
          fill="currentColor"
        />
      </svg>
    ),
    bgClass: 'rg-toast--error',
    accentColor: '#FB2C36', // reddark
    iconBg: '#FFE5E6', // redlight
    iconColor: '#FB2C36', // reddark
    // titleColor: '#9B1C31',
    titleColor: '#FB2C36',
    titleKey: 'toast.error'
  },
  INFO: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V9H11V15ZM11 7H9V5H11V7Z"
          fill="currentColor"
        />
      </svg>
    ),
    bgClass: 'rg-toast--info',
    accentColor: '#1447E6', // Blue
    iconBg: '#E8F9FF', // Blue-100
    iconColor: '#1447E6', // Blue
    titleColor: '#1447E6',
    titleKey: 'toast.info'
  },
  WARNING: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M1 18H19L10 1L1 18ZM11 15H9V13H11V15ZM11 12H9V8H11V12Z"
          fill="currentColor"
        />
      </svg>
    ),
    bgClass: 'rg-toast--warning',
    accentColor: '#F2A65A', // accent-warm / warning
    iconBg: '#FEF3C7', // light amber (draft badge bg)
    iconColor: '#D97706', // amber-600 (draft badge text)
    titleColor: '#F2A65A',
    // titleColor: '#92400E',
    titleKey: 'toast.warning'
  }
};

const CustomToast = ({ message, type, closeToast }: CustomToastProps) => {
  const { t } = useTranslation('common');
  const config = toastConfig[type] ?? toastConfig.INFO;
  const title = t(config.titleKey);
  const text = typeof message === 'string' ? message : String(message ?? '');

  return (
    <div className={`rg-toast ${config.bgClass}`}>
      {/* Left accent bar */}
      <div
        className="rg-toast__accent"
        style={{ backgroundColor: config.accentColor }}
      />

      {/* Icon */}
      <div
        className="rg-toast__icon"
        style={{ backgroundColor: config.iconBg, color: config.iconColor }}
      >
        {config.icon}
      </div>

      {/* Content */}
      <div className="rg-toast__content">
        <span className="rg-toast__title" style={{ color: config.titleColor }}>
          {typeof title === 'string' ? title : ''}
        </span>
        <span className="rg-toast__message">{text}</span>
      </div>

      {/* Close button */}
      {closeToast && (
        <button
          className="rg-toast__close"
          onClick={closeToast}
          aria-label={t('toast.close')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M13 1L1 13M1 1L13 13"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
};

export default CustomToast;
