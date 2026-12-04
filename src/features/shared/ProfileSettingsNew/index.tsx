import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode
} from 'react';

import {
  useMyAccountDeletionRequest,
  useRequestAccountDeletion
} from '@api/accountDeletion';
import { useChangeOwnPassword } from '@api/auth';
import { ACCOUNT_DELETION_REASON_MAX_LENGTH } from '@api/types/accountDeletion.dto';
import { SelfProfileDTO, UpdateSelfProfileDTO } from '@api/types/user.dto';
import {
  useGetMyProfile,
  useGetMyNotificationPreferences,
  useMyProfileImageUrl,
  useRemoveMyProfileImage,
  useUpdateMyNotificationPreferences,
  useUpdateMyProfile,
  useUpdateMySecuritySettings,
  useUploadMyProfileImage
} from '@api/user';
import { getErrorToastMessage } from '@api/utils/shouldToastQueryError';
import LanguageSwitcher from '@components/LanguageSwitcher';
import PrivacyPolicyLink from '@components/PrivacyPolicyLink';
import { StateCountyFields } from '@components/StateCountyFields';
import { yupResolver } from '@hookform/resolvers/yup';
import Icon, { IconNameType } from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import PasswordChecker from '@lib/Common/PasswordChecker';
import PasswordField from '@lib/Common/PasswordField';
import { usePWAContext } from '@lib/Common/PWAContext';
import TruncatedTextWithTooltip from '@lib/Common/TruncatedTextWithTooltip';
import {
  FILE_MAGIC_PROFILE,
  validateFilesMagicBytes
} from '@lib/fileValidation';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { currentUser } from '@redux/ducks/user';
import {
  createChangeOwnPasswordSchema,
  ChangeOwnPasswordType
} from '@schema/authSchema.i18n';
import { selfProfileSchema, SelfProfileSchemaType } from '@schema/userSchema';
import clsx from 'clsx';
import { SubmitHandler, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { normalizePreferredLanguage } from '@/constants/preferredLanguage';
import { handleLogout } from '@/features/Authentication/utils';
import CommunicationPreferencesCard from '@/features/shared/CommunicationPreferences/CommunicationPreferencesCard';
import DisplayPreferencesCard from '@/features/shared/DisplayPreferences/DisplayPreferencesCard';
import {
  combineName,
  formatPhoneNumber,
  formatRoleDisplayName,
  showToast
} from '@/helper';
import { formatDate } from '@/helper/dateUtils';

import {
  buildAccountDeletionPayload,
  getPendingDeletionRequestedAt
} from './accountDeletion';

type RowActionProps = {
  icon: IconNameType;
  title: string;
  description: string;
  onClick?: () => void;
  danger?: boolean;
  badge?: string;
  disabled?: boolean;
};

type PreferenceKey = 'shiftReminders' | 'messages' | 'actionCenter' | 'forms';

const preferenceRowConfig: {
  key: PreferenceKey;
  icon: IconNameType;
  titleKey:
    | 'notifications.shiftReminders.title'
    | 'notifications.messages.title'
    | 'notifications.actionCenter.title'
    | 'notifications.forms.title';
  descriptionKey:
    | 'notifications.shiftReminders.description'
    | 'notifications.messages.description'
    | 'notifications.actionCenter.description'
    | 'notifications.forms.description';
}[] = [
  {
    key: 'shiftReminders',
    icon: 'calendaroutline',
    titleKey: 'notifications.shiftReminders.title',
    descriptionKey: 'notifications.shiftReminders.description'
  },
  {
    key: 'messages',
    icon: 'messagecheck',
    titleKey: 'notifications.messages.title',
    descriptionKey: 'notifications.messages.description'
  },
  {
    key: 'actionCenter',
    icon: 'alerttriangle',
    titleKey: 'notifications.actionCenter.title',
    descriptionKey: 'notifications.actionCenter.description'
  },
  {
    key: 'forms',
    icon: 'filetext',
    titleKey: 'notifications.forms.title',
    descriptionKey: 'notifications.forms.description'
  }
];

const emptyProfileValues: SelfProfileSchemaType = {
  firstName: '',
  lastName: '',
  phone: '',
  state: '',
  county: ''
};

const emptyPasswordValues: ChangeOwnPasswordType = {
  currentPassword: '',
  password: '',
  confirmPassword: ''
};

const STORAGE_KEY_DO_NOT_REMIND = 'pwa_install_do_not_remind';

const splitFullName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' ')
  };
};

const getInitials = (firstName?: string, lastName?: string) =>
  `${firstName?.trim().charAt(0) ?? ''}${lastName?.trim().charAt(0) ?? ''}`.toUpperCase() ||
  '?';

const formatRoleDisplay = (
  role: SelfProfileDTO['role'] | undefined,
  userFallback: string
) => {
  if (!role) return userFallback;
  const slug = role.slug?.toUpperCase();
  const name = formatRoleDisplayName(role.name, role.slug);
  if (!name) return slug ?? userFallback;
  if (!slug || name.toUpperCase() === slug) return name;
  return `${name} (${slug})`;
};

const formatJoinedDate = (
  joinedAt: string | undefined,
  notAvailable: string
) => {
  if (!joinedAt) return notAvailable;
  return formatDate(joinedAt) || notAvailable;
};

// const profileContactIconBoxClass =
//   'h-6 w-6 shrink-0 rounded-md border border-dsp-brand/10 bg-dsp-brand/[0.03] flex items-center justify-center dark:border-border dark:bg-background dark:text-info';
const profileContactIconClass =
  'icon-wrapper size-[22px] rounded-[4px] p-[3px] border border-mediumDarkBorder stroke-primary lg:size-[24px] dark:border-border dark:stroke-brand100';
// const sectionIconBoxClass =
//   'h-8 w-8 shrink-0 rounded-md border border-dsp-brand/10 bg-dsp-brand/[0.03] flex items-center justify-center dark:border-border dark:bg-background dark:text-info';

const ProfileContactRow = ({
  icon,
  children
}: {
  icon: IconNameType;
  children: ReactNode;
}) => (
  <div className="flex items-center gap-3 text-[12px] text-grey500">
    <Icon name={icon} strokeWidth="2" className={profileContactIconClass} />
    <span className="inline-block">{children}</span>
  </div>
);

const buildProfileValues = (
  profile?: SelfProfileDTO,
  fallback?: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    state?: string;
    county?: string;
  }
): SelfProfileSchemaType => ({
  firstName: profile?.firstName ?? fallback?.firstName ?? '',
  lastName: profile?.lastName ?? fallback?.lastName ?? '',
  phone: profile?.phone ?? fallback?.phone ?? '',
  state: profile?.state ?? fallback?.state ?? '',
  county: profile?.county ?? fallback?.county ?? ''
});

// const Card = ({
//   title,
//   children,
//   action
// }: {
//   title: string;
//   children: ReactNode;
//   action?: ReactNode;
// }) => (
//   <section className="w-full bg-card border border-border rounded-lg p-5">
//     <div className="flex items-center justify-between gap-3 mb-5">
//       <h2 className="text-lg font-semibold text-foreground">{title}</h2>
//       {action}
//     </div>
//     {children}
//   </section>
// );

const RowAction = ({
  icon,
  title,
  description,
  onClick,
  danger = false,
  badge,
  disabled = false
}: RowActionProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="w-full flex items-center gap-3 disabled:cursor-default"
  >
    <Icon
      name={icon}
      strokeWidth="1"
      className={`size-[34px] border border-mediumDarkBorder rounded-md p-1.5 ${danger ? 'stroke-error600 dark:border dark:border-error600' : 'stroke-primary dark:stroke-base100'} dark:bg-base500 dark:border-border`}
    />
    <div className="min-w-0 flex-1">
      <p className="flex items-center gap-1 text-sm font-semibold text-grey500">
        <span className="inline-block">{title}</span>
        {badge && (
          <span className="inline-block text-xs leading-[12px] font-medium py-1 px-2 bg-grey200 text-grey500 rounded-[100px] dark:bg-base500">
            {badge}
          </span>
        )}
      </p>
      <p className="block text-xs text-grey500 mt-0.5 text-left">
        {description}
      </p>
    </div>
    <Icon
      name="chevronDown"
      strokeWidth="2"
      className="icon-wrapper size-[20px] -rotate-90 stroke-grey500"
    />
  </button>
);

const PreferenceRow = ({
  icon,
  title,
  description,
  checked,
  onToggle,
  disabled = false
}: {
  icon: IconNameType;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) => (
  <div className="flex items-center gap-3 py-1">
    <Icon
      name={icon}
      strokeWidth="1"
      className="size-[34px] border border-mediumDarkBorder rounded-md p-1.5 stroke-primary dark:stroke-base100 dark:border-border dark:bg-base500"
    />
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-grey500 lg:text-[12px]">
        {title}
      </p>
      <p className="block text-xs text-grey500 mt-0.5 text-left lg:text-[11px]">
        {description}
      </p>
    </div>
    <button
      type="button"
      aria-pressed={checked}
      onClick={onToggle}
      disabled={disabled}
      className={clsx(
        'toggleBtnRG cursor-pointer disabled:cursor-not-allowed',
        disabled && 'disabled',
        checked ? 'active' : ''
      )}
    >
      <span className={clsx('toggleBtnRoundRG')} />
    </button>
  </div>
);

const AppSettingsCard = ({
  canInstall,
  onInstall,
  pwaDoNotRemind,
  onPwaDoNotRemindChange
}: {
  canInstall: boolean;
  onInstall: () => void;
  pwaDoNotRemind: boolean;
  onPwaDoNotRemindChange: (checked: boolean) => void;
}) => {
  const { t } = useTranslation('profile');

  return (
    <section className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
      <h2 className="text-[18px] font-semibold text-grey500 mb-4 lg:mb-[20px]">
        {t('appSettings.title')}
      </h2>
      <div className="mt-5 flex items-center gap-3">
        <Icon
          name="calendarDays"
          strokeWidth="1"
          className="size-[34px] border border-mediumDarkBorder rounded-md p-1.5 pl-1.75 stroke-primary dark:stroke-base100 dark:bg-base500 dark:border-border"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-grey500">
            {t('appSettings.installApp')}
          </p>
          <p className="block text-xs text-grey500 mt-0.5 text-left">
            {t('appSettings.installDescription')}
          </p>
        </div>
        <button
          type="button"
          onClick={onInstall}
          disabled={!canInstall}
          aria-label={t('appSettings.installAria')}
          title={
            canInstall
              ? t('appSettings.installTitle')
              : t('appSettings.installUnavailable')
          }
          className="size-[30px] cursor-pointer border border-mediumDarkBorder rounded-md p-1 dark:border-base200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon
            name="download"
            className="icon-wrapper size-full stroke-primary dark:stroke-success500"
          />
        </button>
      </div>
      <div className="border-t border-mediumDarkBorder mt-4 pt-4 lg:pt-[20px] lg:mt-[20px] dark:border-border">
        <label className="inline-flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={pwaDoNotRemind}
            onChange={(event) => onPwaDoNotRemindChange(event.target.checked)}
            className="checkbox_icon size-[18px] rounded cursor-pointer"
          />
          <div>
            <p className="text-sm font-semibold text-grey500">
              {t('appSettings.doNotRemind')}
            </p>
            <p className="block text-xs text-grey400 mt-0.5 text-left dark:text-[#ffffff]">
              {t('appSettings.doNotRemindDescription')}
            </p>
          </div>
        </label>
      </div>
    </section>
  );
};

const ProfileSettingsNew = () => {
  const { t } = useTranslation('profile');
  const { t: tCommon } = useTranslation('common');
  const { t: tLayout } = useTranslation('layout');
  const authUser = useSelector(currentUser);
  const { isInstallable, installPWA } = usePWAContext();
  const { data: profile, isLoading: isProfileLoading } = useGetMyProfile();
  const { data: notificationPreferences, isLoading: isPreferencesLoading } =
    useGetMyNotificationPreferences();
  const { mutateAsync: updateMyProfile, isPending: isUpdatingProfile } =
    useUpdateMyProfile();
  const { mutateAsync: updateNotificationPreferences } =
    useUpdateMyNotificationPreferences();
  const { mutateAsync: updateSecuritySettings, isPending: isUpdatingSecurity } =
    useUpdateMySecuritySettings();
  const { mutateAsync: changeOwnPassword, isPending: isChangingPassword } =
    useChangeOwnPassword();
  const { mutateAsync: uploadMyProfileImage, isPending: isUploadingProfile } =
    useUploadMyProfileImage();
  const { mutateAsync: removeMyProfileImage, isPending: isRemovingProfile } =
    useRemoveMyProfileImage();

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const { data: accountDeletion, isLoading: isAccountDeletionLoading } =
    useMyAccountDeletionRequest();
  const {
    mutateAsync: requestAccountDeletion,
    isPending: isRequestingDeletion
  } = useRequestAccountDeletion();
  const [installOutcome, setInstallOutcome] = useState<
    'accepted' | 'dismissed' | null
  >(null);
  const [pwaDoNotRemind, setPwaDoNotRemind] = useState(() =>
    Boolean(localStorage.getItem(STORAGE_KEY_DO_NOT_REMIND))
  );
  const [editFullName, setEditFullName] = useState('');
  const editPhotoInputRef = useRef<HTMLInputElement>(null);
  const { imageUrl: profilePreviewUrl, isLoading: isProfileImageLoading } =
    useMyProfileImageUrl();
  const [preferences, setPreferences] = useState<
    Record<PreferenceKey, boolean>
  >({
    shiftReminders: true,
    messages: true,
    actionCenter: true,
    forms: true
  });
  const preferencesRef = useRef(preferences);
  const preferenceHydratedRef = useRef(false);
  const preferenceSyncTailRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    // Hydrate once. Later refetches must not snap a switch back while a save
    // is still catching up to the clicks the user already made.
    if (!notificationPreferences || preferenceHydratedRef.current) {
      return;
    }

    preferenceHydratedRef.current = true;
    preferencesRef.current = notificationPreferences;
    setPreferences(notificationPreferences);
  }, [notificationPreferences]);

  useEffect(() => {
    if (!profile?.preferredLanguage) {
      return;
    }

    dispatchSetUser({
      preferredLanguage: normalizePreferredLanguage(profile.preferredLanguage)
    });
  }, [profile?.preferredLanguage]);

  useEffect(() => {
    if (pwaDoNotRemind) {
      localStorage.setItem(STORAGE_KEY_DO_NOT_REMIND, 'true');
    } else {
      localStorage.removeItem(STORAGE_KEY_DO_NOT_REMIND);
    }
  }, [pwaDoNotRemind]);

  const profileValues = useMemo(
    () => buildProfileValues(profile, authUser),
    [authUser, profile]
  );

  const {
    formState: { errors: profileErrors },
    handleSubmit: handleProfileSubmit,
    register: registerProfile,
    reset: resetProfile,
    control: profileControl,
    setValue: setProfileValue
  } = useForm<SelfProfileSchemaType>({
    mode: 'onChange',
    defaultValues: emptyProfileValues,
    resolver: yupResolver(selfProfileSchema) as Resolver<SelfProfileSchemaType>
  });

  const changeOwnPasswordSchema = useMemo(
    () => createChangeOwnPasswordSchema(tCommon),
    [tCommon]
  );

  const {
    formState: { errors: passwordErrors },
    handleSubmit: handlePasswordSubmit,
    register: registerPassword,
    reset: resetPassword,
    watch: watchPassword
  } = useForm<ChangeOwnPasswordType>({
    mode: 'onChange',
    defaultValues: emptyPasswordValues,
    resolver: yupResolver(changeOwnPasswordSchema)
  });

  useEffect(() => {
    resetProfile(profileValues);
    setEditFullName(
      combineName({
        names: [profileValues.firstName, profileValues.lastName]
      })
    );
  }, [profileValues, resetProfile]);

  const isProfileImageBusy =
    isProfileImageLoading || isUploadingProfile || isRemovingProfile;

  const handleSelectProfileImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    const picked = Array.from(files).slice(0, 1);
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      FILE_MAGIC_PROFILE.shiftPhotos
    );

    if (rejected.length > 0) {
      showToast(rejected[0].message, 'ERROR');
    }

    const nextFile = accepted[0];
    e.target.value = '';
    if (!nextFile) return;

    try {
      await uploadMyProfileImage(nextFile);
    } catch {
      /* toast handled by mutation */
    }
  };

  const handleRemoveProfileImage = async () => {
    try {
      await removeMyProfileImage();
    } catch {
      /* toast handled by mutation */
    }
  };

  const displayName = combineName({
    names: [profileValues.firstName, profileValues.lastName]
  });
  const roleDisplay = formatRoleDisplay(
    profile?.role ?? authUser.role ?? undefined,
    t('profileInfo.userFallback')
  );
  const initials = getInitials(profileValues.firstName, profileValues.lastName);
  const joinedDate = isProfileLoading
    ? '...'
    : formatJoinedDate(
        profile?.joinedAt ?? profile?.createdAt,
        t('profileInfo.notAvailable')
      );
  const location = [profileValues.state, profileValues.county]
    .filter(Boolean)
    .join(', ');
  const formattedPhone = profileValues.phone
    ? formatPhoneNumber(profileValues.phone)
    : '';

  const handleInstall = async () => {
    const outcome = await installPWA();
    setInstallOutcome(outcome ?? null);
  };

  const handleProfileFormSubmit: SubmitHandler<SelfProfileSchemaType> = async (
    data
  ) => {
    const { firstName, lastName } = splitFullName(editFullName);

    if (!firstName || !lastName) {
      showToast(t('profileInfo.nameRequired'), 'ERROR');
      return;
    }

    await updateMyProfile({
      ...(data as UpdateSelfProfileDTO),
      firstName,
      lastName
    });
    setIsEditProfileOpen(false);
  };

  const handlePasswordFormSubmit: SubmitHandler<ChangeOwnPasswordType> = async (
    data
  ) => {
    await changeOwnPassword({
      current_password: data.currentPassword,
      new_password: data.password
    });
    resetPassword(emptyPasswordValues);
    setIsPasswordOpen(false);
  };

  const handlePreferenceToggle = (key: PreferenceKey) => {
    const nextPreferences = {
      ...preferencesRef.current,
      [key]: !preferencesRef.current[key]
    };

    preferenceHydratedRef.current = true;
    preferencesRef.current = nextPreferences;
    setPreferences(nextPreferences);

    const snapshot = nextPreferences;
    preferenceSyncTailRef.current = preferenceSyncTailRef.current
      .catch(() => undefined)
      .then(async () => {
        // A newer click already replaced this snapshot. Skip the stale save.
        if (preferencesRef.current !== snapshot) return;

        try {
          await updateNotificationPreferences(snapshot);
        } catch {
          if (preferencesRef.current !== snapshot) return;

          const rolledBack = {
            ...snapshot,
            [key]: !snapshot[key]
          };
          preferencesRef.current = rolledBack;
          setPreferences(rolledBack);
        }
      });
  };

  const handleTwoFactorToggle = async () => {
    await updateSecuritySettings({
      twoFactorEnabled: !profile?.twoFactorEnabled
    });
  };

  const password = watchPassword('password') || '';
  const confirmPassword = watchPassword('confirmPassword') || '';
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const canInstallPWA =
    isInstallable && !isStandalone && installOutcome !== 'accepted';

  const deletionRequestedAt = getPendingDeletionRequestedAt(accountDeletion);
  const deletionStatusText = deletionRequestedAt
    ? t('account.deletionRequestedOn', {
        date: formatDate(deletionRequestedAt) || deletionRequestedAt
      })
    : null;

  const closeDeleteAccountModal = () => {
    if (isRequestingDeletion) return;
    setIsDeleteAccountOpen(false);
    setDeletionReason('');
  };

  const handleRequestAccountDeletion = async () => {
    try {
      await requestAccountDeletion(
        buildAccountDeletionPayload(
          deletionReason,
          ACCOUNT_DELETION_REASON_MAX_LENGTH
        )
      );
      showToast(t('account.afterSending'), 'SUCCESS');
      setIsDeleteAccountOpen(false);
      setDeletionReason('');
    } catch (error) {
      // The mutation runs with toasts off (it shows its own localized success),
      // so surface failures such as 409 "already pending" here.
      showToast(getErrorToastMessage(error), 'ERROR');
    }
  };

  const renderAccountCard = () => (
    <div
      id="profile-account"
      className="scroll-mt-24 border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200"
    >
      <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
        <h3 className="text-[18px] font-semibold text-grey500">
          {t('account.title')}
        </h3>
        <button
          type="button"
          onClick={() => setIsLogoutModalOpen(true)}
          className="inline-flex items-center cursor-pointer gap-1.5 rounded-md border border-destructive/40 bg-transparent px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 lg:gap-2 lg:text-[12px] dark:border-destructive/50"
        >
          <Icon
            name="logout"
            strokeWidth="2"
            className="icon-wrapper size-[14px] stroke-current rotate-180"
          />
          <span className="inline-block">{tLayout('logout')}</span>
        </button>
      </div>
      <RowAction
        icon="trash2"
        title={t('account.deleteAccount')}
        description={deletionStatusText ?? t('account.deleteDescription')}
        danger
        disabled={Boolean(deletionRequestedAt) || isAccountDeletionLoading}
        onClick={() => setIsDeleteAccountOpen(true)}
      />
      <div className="border-t border-mediumDarkBorder mt-4 pt-4 lg:pt-[20px] lg:mt-[20px] dark:border-border">
        <div className="flex items-center gap-3">
          <Icon
            name="shieldCheck"
            strokeWidth="1"
            className="size-[34px] border border-mediumDarkBorder rounded-md p-1.5 stroke-primary dark:stroke-base100 dark:bg-base500 dark:border-border"
          />
          <div className="min-w-0 flex-1">
            <PrivacyPolicyLink
              url={profile?.privacyPolicyUrl}
              className="text-sm! font-semibold"
            />
            <p className="block text-xs text-grey500 mt-0.5 text-left">
              {t('account.privacyPolicyDescription')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-full w-full">
      <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[10px]">
        <div className="flex min-w-0 flex-col gap-[10px]">
          <div className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
            <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
              <h3 className="text-[18px] font-semibold text-grey500">
                {t('profileInfo.title')}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(true)}
                className="inline-flex items-center cursor-pointer gap-1.5 rounded-md border border-mediumDarkBorder px-3 py-2 pb-2.25 text-sm font-medium text-grey500 hover:bg-grey100 lg:gap-2 lg:text-[12px] dark:bg-base500 dark:border-base200"
              >
                <Icon
                  name="pencilLine"
                  strokeWidth="2"
                  className="icon-wrapper size-[12px] stroke-grey500"
                />
                <span className="inline-block">{t('profileInfo.edit')}</span>
              </button>
            </div>
            <div className="rounded-xl border border-mediumDarkBorder p-5 dark:border-transparent dark:bg-base500">
              <div className="flex min-w-0 items-center gap-4">
                <div className="size-[62px] shrink-0 rounded-full border border-mediumDarkBorder overflow-hidden flex items-center justify-center text-[24px] text-grey500">
                  {profilePreviewUrl ? (
                    <img
                      src={profilePreviewUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : isProfileImageBusy ? (
                    <span className="text-xs text-muted-foreground">...</span>
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <TruncatedTextWithTooltip
                    text={
                      isProfileLoading ? t('profileInfo.loading') : displayName
                    }
                    maxWidthClass="max-w-full"
                    placement="bottom"
                    className="w-full text-[16px] leading-5 font-semibold text-grey500"
                  />
                  <p className="text-[12px] text-grey500">
                    {t('profileInfo.role')}:{' '}
                    <span className="text-success500">{roleDisplay}</span>
                  </p>
                  <p className="text-[12px] text-grey500">
                    {t('profileInfo.joined')}:{' '}
                    <span className="">{joinedDate}</span>
                  </p>
                </div>
              </div>

              <div className="border-t border-mediumDarkBorder my-5 lg:my-[20px] dark:border-border" />

              <div className="flex flex-col gap-4">
                <ProfileContactRow icon="mail">
                  {profile?.email ?? authUser.email}
                </ProfileContactRow>
                <ProfileContactRow icon="phone">
                  {formattedPhone || t('profileInfo.notProvided')}
                </ProfileContactRow>
                <ProfileContactRow icon="mapPin">
                  {location || t('profileInfo.notProvided')}
                </ProfileContactRow>
              </div>
            </div>
          </div>

          {/* Mobile: Communication + Account under profile — sidebar logout is desktop-only. */}
          <div className="lg:hidden flex flex-col gap-[10px]">
            <CommunicationPreferencesCard />
            {renderAccountCard()}
          </div>

          <div className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
            <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
              <h3 className="text-[18px] font-semibold text-grey500">
                {t('security.title')}
              </h3>
            </div>
            <div className="flex flex-col gap-3 lg:gap-[16px]">
              <RowAction
                icon="keyRound"
                title={t('security.changePassword')}
                description={t('security.changePasswordDescription')}
                onClick={() => setIsPasswordOpen(true)}
              />
              <PreferenceRow
                icon="shieldCheck"
                title={t('security.twoFactor')}
                description={t('security.twoFactorDescription')}
                checked={Boolean(profile?.twoFactorEnabled)}
                onToggle={handleTwoFactorToggle}
                disabled={isProfileLoading || isUpdatingSecurity}
              />
            </div>
          </div>
          <DisplayPreferencesCard />
        </div>

        <div className="flex min-w-0 flex-col gap-[10px]">
          <AppSettingsCard
            canInstall={canInstallPWA}
            onInstall={handleInstall}
            pwaDoNotRemind={pwaDoNotRemind}
            onPwaDoNotRemindChange={setPwaDoNotRemind}
          />

          <div className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
            <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
              <h3 className="text-[18px] font-semibold text-grey500">
                {t('language.title')}
              </h3>
            </div>
            <div className="flex items-start gap-3 py-1">
              <Icon
                name="setting"
                strokeWidth="1"
                className="size-[34px] border border-mediumDarkBorder rounded-md p-1.5 stroke-primary dark:stroke-base100 dark:border-border dark:bg-base500"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-grey500">
                  {t('language.title')}
                </p>
                <p className="block text-xs text-grey500 mt-0.5 text-left">
                  {t('language.description')}
                </p>
                <LanguageSwitcher
                  showFullLabels
                  disabled={isProfileLoading}
                  className="mt-3 w-full max-w-full"
                />
              </div>
            </div>
          </div>

          <div className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
            <div className="flex items-center justify-between gap-[10px] mb-4 lg:mb-[20px]">
              <h3 className="text-[18px] font-semibold text-grey500">
                {t('notifications.title')}
              </h3>
            </div>
            <div className="flex flex-col gap-4 lg:gap-[16px]">
              {preferenceRowConfig.map((item) => (
                <PreferenceRow
                  key={item.key}
                  icon={item.icon}
                  title={t(item.titleKey)}
                  description={t(item.descriptionKey)}
                  checked={preferences[item.key]}
                  onToggle={() => handlePreferenceToggle(item.key)}
                  disabled={isPreferencesLoading}
                />
              ))}
            </div>
          </div>

          {/* Extra scroll room on phone so the last preference row clears the fixed bottom nav. */}
          <div className="h-14 shrink-0 md:hidden" aria-hidden="true" />

          {/* Desktop: Communication above Account in the right column. */}
          <div className="hidden lg:flex lg:flex-col lg:gap-[10px]">
            <CommunicationPreferencesCard />
            {renderAccountCard()}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title={tLayout('logOutTitle')}
        parentTitleInnerClassName="flex items-center justify-between"
        titleClassName="text-[18px]! sm:text-[20px]!"
        footer={
          <>
            <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-success500"
              >
                <span className="inline-block">{tLayout('cancel')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleLogout();
                  setIsLogoutModalOpen(false);
                }}
                className="sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-error600 text-[#ffffff] font-medium border-[1px] border-error600 rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto"
              >
                <span className="inline-block">{tLayout('yesLogOut')}</span>
              </button>
            </div>
          </>
        }
        parentTitleClassName="border-b-0 pb-0"
        contentClassName="pt-2.5"
      >
        <p className="text-grey500 text-base text-center py-[30px]">
          {tLayout('logOutConfirm')}
        </p>
      </Modal>

      <Modal
        isOpen={isDeleteAccountOpen}
        onClose={closeDeleteAccountModal}
        title={t('account.confirmationTitle')}
        className="w-[500px] max-w-full"
        parentTitleInnerClassName="flex items-center justify-between"
        titleClassName="text-[18px]! sm:text-[20px]!"
        width="sm"
        footer={
          <>
            <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
              <button
                type="button"
                onClick={closeDeleteAccountModal}
                disabled={isRequestingDeletion}
                className="sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-success500 disabled:opacity-50"
              >
                <span className="inline-block">
                  {tCommon('buttons.cancel')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleRequestAccountDeletion()}
                disabled={isRequestingDeletion}
                className="sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-error600 text-[#ffffff] font-medium border-[1px] border-error600 rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="inline-block">
                  {isRequestingDeletion
                    ? t('account.requesting')
                    : t('account.requestDeletion')}
                </span>
              </button>
            </div>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-grey500">
            {t('account.confirmationMessage')}
          </p>
          <div>
            <label htmlFor="account-deletion-reason" className="fieldLabelRG">
              {t('account.reasonLabel')}
            </label>
            <textarea
              id="account-deletion-reason"
              rows={4}
              value={deletionReason}
              maxLength={ACCOUNT_DELETION_REASON_MAX_LENGTH}
              onChange={(event) => setDeletionReason(event.target.value)}
              placeholder={t('account.reasonPlaceholder')}
              disabled={isRequestingDeletion}
              className="textareaRG"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => {
          resetProfile(profileValues);
          setEditFullName(displayName);
          setIsEditProfileOpen(false);
        }}
        title={<></>}
        width="2xl"
        parentTitleClassName="items-start p-4 sm:p-6 !pb-0 sm:!pb-0"
        parentTitleInnerClassName="!border-b-0"
        titleClassName="min-w-0 flex-1"
        contentClassName="p-4 sm:p-6 !pt-0 sm:!pt-0"
      >
        <div className="rounded-[8px] border border-mediumDarkBorder p-[20px] dark:bg-base400 dark:border-transparent">
          <form className="">
            <div className="text-[12px] text-grey500 mb-5">
              {t('profileInfo.modalSubtitle')}
            </div>
            <div className="flex min-w-0 items-center gap-[16px]">
              <input
                ref={editPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                className="sr-only"
                onChange={handleSelectProfileImage}
              />
              <button
                type="button"
                onClick={() => editPhotoInputRef.current?.click()}
                className="size-[80px] shrink-0 flex items-center justify-center rounded-full border border-mediumDarkBorder relative"
                aria-label={t('profileInfo.changePhotoAria')}
              >
                {profilePreviewUrl ? (
                  <Icon
                    onClick={handleRemoveProfileImage}
                    name="x"
                    strokeWidth="2"
                    svgWrapperClass="relative left-[1px]"
                    className={`size-[18px] cursor-pointer z-[3] absolute top-0 right-0 bg-white rounded-full border border-mediumDarkBorder shadow-xl p-0.5 stroke-error600 ${isRemovingProfile && 'opacity-50 pointer-events-none'}`}
                  />
                ) : null}
                {profilePreviewUrl ? (
                  <img
                    src={profilePreviewUrl}
                    alt=""
                    className="size-full! object-cover object-center absolute top-0 left-0 rounded-full"
                  />
                ) : isProfileImageBusy ? (
                  <span className="text-sm text-grey500">...</span>
                ) : (
                  <span className="text-[32px] text-grey500">{initials}</span>
                )}
                <span className="absolute bottom-0 right-0 cursor-pointer size-[24px] p-1.5 bg-peach-50 rounded-full md:size-[28px] md:bottom-[-2px] dark:bg-dsp-hub-accent-surface">
                  <Icon
                    name="camara"
                    strokeWidth="2"
                    className="icon-wrapper size-full stroke-success700 relative left-[1px]"
                  />
                </span>
              </button>

              <div className="min-w-0 flex-1">
                <TruncatedTextWithTooltip
                  text={displayName}
                  maxWidthClass="max-w-full"
                  placement="bottom"
                  className="w-full text-[16px] leading-5 font-semibold text-grey500"
                />
                <p className="text-[12px] text-grey500">
                  {t('profileInfo.role')}:{' '}
                  <span className="text-success500">{roleDisplay}</span>
                </p>
                <p className="text-[12px] text-grey500">
                  {t('profileInfo.joined')}: {joinedDate}
                </p>
              </div>
            </div>

            <div className="border-t border-mediumDarkBorder my-5 dark:border-base200" />

            <div className="grid grid-cols-2 gap-[10px] md:gap-[20px]">
              <div className="mb-[12px] md:mb-[20px]">
                <label className="fieldLabelRG">
                  {t('profileInfo.fullName')}
                </label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(event) => setEditFullName(event.target.value)}
                  className="inputRG"
                  placeholder={t('profileInfo.fullNamePlaceholder')}
                />
              </div>
              <div className="mb-[12px] md:mb-[20px]">
                <label className="fieldLabelRG">{t('profileInfo.email')}</label>
                <input
                  type="email"
                  value={profile?.email ?? authUser.email}
                  disabled
                  className="inputRG"
                />
              </div>
            </div>

            <div className="mb-[12px] md:mb-[20px] md:grid md:grid-cols-2 md:gap-[20px]">
              <div className="w-full">
                <label className="fieldLabelRG">{t('profileInfo.phone')}</label>
                <div className="phoneFieldRG">
                  <span className="phoneFlagRG">
                    <span aria-hidden>🇺🇸</span>
                  </span>
                  <input
                    type="text"
                    {...registerProfile('phone')}
                    className="inputRG"
                    placeholder={t('profileInfo.phonePlaceholder')}
                  />
                </div>
                {profileErrors.phone?.message ? (
                  <p className="mt-1 text-xs text-error600">
                    {profileErrors.phone.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-[12px] mb-[12px] md:grid-cols-2 md:gap-[20px] md:mb-[20px]">
              <StateCountyFields
                control={profileControl}
                setValue={setProfileValue}
                stateName="state"
                countyName="county"
                stateError={profileErrors.state?.message}
                countyError={profileErrors.county?.message}
                portalRootId="profile-settings-modal"
              />
            </div>
            <div className="mb-[12px] md:mb-[20px]">
              <p className="fieldLabelRG">{t('profileInfo.aboutMe')}</p>
              <textarea
                disabled
                rows={4}
                placeholder={t('profileInfo.aboutMePlaceholder')}
                className="textareaRG"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 md:flex md:justify-end md:grid-cols-none">
              <button
                type="button"
                onClick={() => {
                  resetProfile(profileValues);
                  setEditFullName(displayName);
                  setIsEditProfileOpen(false);
                }}
                className="w-full h-[38px] cursor-pointer px-[14px] text-[12px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] md:w-auto md:min-w-[120px] dark:border-base200"
              >
                <span className="inline-block">
                  {tCommon('buttons.cancel')}
                </span>
              </button>
              <button
                type="button"
                onClick={handleProfileSubmit(handleProfileFormSubmit)}
                className="w-full h-[38px] cursor-pointer px-[14px] text-[12px] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center bg-success700 text-[#ffffff] md:h-[42px] md:w-auto md:min-w-[120px]"
              >
                <span className="inline-block">
                  {isUpdatingProfile
                    ? t('profileInfo.saving')
                    : t('profileInfo.saveChanges')}
                </span>
              </button>
            </div>
          </form>
        </div>
      </Modal>

      <Modal
        isOpen={isPasswordOpen}
        onClose={() => {
          resetPassword(emptyPasswordValues);
          setIsPasswordOpen(false);
        }}
        title={t('security.modalTitle')}
        className="w-[500px] max-w-full"
        parentTitleInnerClassName="flex items-center justify-between"
        titleClassName="text-[18px]! sm:text-[20px]!"
        width="sm"
        footer={
          <>
            <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
              <button
                type="button"
                onClick={() => {
                  resetPassword(emptyPasswordValues);
                  setIsPasswordOpen(false);
                }}
                className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-success500`}
              >
                <span className="inline-block">
                  {tCommon('buttons.cancel')}
                </span>
              </button>

              <button
                type="button"
                onClick={handlePasswordSubmit(handlePasswordFormSubmit)}
                className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto ${isChangingPassword && 'opacity-50 pointer-events-none'}`}
              >
                <span className="inline-block">
                  {t('security.updatePassword')}
                </span>
              </button>
            </div>
          </>
        }
      >
        <form className="flex flex-col gap-4">
          <PasswordField
            name="currentPassword"
            register={registerPassword}
            label={t('security.currentPassword')}
            placeholder={t('security.currentPasswordPlaceholder')}
            error={passwordErrors.currentPassword?.message}
          />
          <PasswordField
            name="password"
            register={registerPassword}
            label={t('security.newPassword')}
            placeholder={t('security.newPasswordPlaceholder')}
            error={passwordErrors.password?.message}
          />
          <PasswordField
            name="confirmPassword"
            register={registerPassword}
            label={t('security.confirmPassword')}
            placeholder={t('security.confirmPasswordPlaceholder')}
            error={passwordErrors.confirmPassword?.message}
          />
          {password.length > 0 && (
            <PasswordChecker
              password={password}
              confirmPassword={confirmPassword}
              showMatchValidation={confirmPassword.length > 0}
            />
          )}
        </form>
      </Modal>
    </div>
  );
};

export default ProfileSettingsNew;
