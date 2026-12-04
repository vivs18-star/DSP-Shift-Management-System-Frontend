import { useEffect, useState } from 'react';

import {
  resolveHasUnreadNotifications,
  useGetLocalNotifications,
  useUnreadNotificationCount
} from '@api/notification';
import { isFamilyPortalRole, USER_ROLE } from '@api/types/user.dto';
import { useMyProfileImageUrl } from '@api/user';
import { getHeaderIdentity } from '@api/utils/sessionUserProfile';
import LanguageSwitcher from '@components/LanguageSwitcher';
import { getDspTutorialUrl } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import CareAvailabilityModal from '@features/care-availability/CareAvailabilityModal';
import DspActiveShiftHeaderBar from '@features/Caregiver/shared/DspActiveShiftHeaderBar';
import RequestTimeCardAdjustmentModal from '@features/Caregiver/TimeCardAdjustment/RequestTimeCardAdjustmentModal';
import FamilyAssignedClientHeaderBar from '@features/Family/components/FamilyAssignedClientHeaderBar';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { useRouteHeaderTitle } from '@hooks/useRouteHeaderTitle';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import TruncatedTextWithTooltip from '@lib/Common/TruncatedTextWithTooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';

import { useTheme } from '@/providers/ThemeProvider';

import CompactHeaderScroller from './CompactHeaderScroller';
import NotificationBell from './NotificationBell';

interface HeaderProps {
  toggleSidebar?: () => void;
}

const DSP_TUTORIAL_RIPPLE_COUNT_KEY = 'dsp_tutorial_ripple_login_count';
const DSP_TUTORIAL_RIPPLE_TOKEN_KEY = 'dsp_tutorial_ripple_counted_token';
const MAX_DSP_TUTORIAL_RIPPLE_LOGINS = 3;

const dspCareAvailabilityButtonClass =
  'w-fit rounded-md bg-blue-100 px-2 py-1 text-left text-[12px] font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-300';

const dspHeaderTimeCardClass =
  'rounded-md! border-border! text-foreground! bg-transparent! px-3! py-1.5! text-xs! sm:text-sm! font-medium! hover:bg-muted/40!';

// function SlidersHorizontalIcon({ className }: { className?: string }) {
//   return (
//     <svg
//       width="16"
//       height="16"
//       viewBox="0 0 16 16"
//       fill="none"
//       xmlns="http://www.w3.org/2000/svg"
//       className={className}
//       aria-hidden
//     >
//       <path
//         d="M2 3.5H14"
//         stroke="currentColor"
//         strokeWidth="1.25"
//         strokeLinecap="round"
//       />
//       <circle cx="11.5" cy="3.5" r="1.5" fill="currentColor" />
//       <path
//         d="M2 8H14"
//         stroke="currentColor"
//         strokeWidth="1.25"
//         strokeLinecap="round"
//       />
//       <circle cx="4.5" cy="8" r="1.5" fill="currentColor" />
//       <path
//         d="M2 12.5H14"
//         stroke="currentColor"
//         strokeWidth="1.25"
//         strokeLinecap="round"
//       />
//       <circle cx="11.5" cy="12.5" r="1.5" fill="currentColor" />
//     </svg>
//   );
// }

const Header = ({ toggleSidebar }: HeaderProps) => {
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [isTutorialModalOpen, setIsTutorialModalOpen] = useState(false);
  const [isCareAvailabilityOpen, setIsCareAvailabilityOpen] = useState(false);
  const [hasCopiedTutorialLink, setHasCopiedTutorialLink] = useState(false);
  const [shouldAnimateTutorialRipple, setShouldAnimateTutorialRipple] =
    useState(false);
  const { data: notifications } = useGetLocalNotifications();
  const { data: unreadCount = 0, isError: unreadCountFailed } =
    useUnreadNotificationCount();
  const hasUnread = resolveHasUnreadNotifications({
    online: navigator.onLine,
    unreadCount,
    unreadCountFailed,
    localNotifications: notifications
  });
  const { isCompactHeader, isPhoneLayout } = useResponsiveLayout();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pageTitle = useRouteHeaderTitle();
  const { t } = useTranslation('layout');
  const user = useAppSelector(currentUser);
  const { imageUrl: profileImageUrl } = useMyProfileImageUrl();
  const {
    initials: profileInitials,
    name: profileName,
    role: profileRole
  } = getHeaderIdentity(user);
  const isDsp = user?.role?.slug === USER_ROLE.DSP;
  const isFamily = isFamilyPortalRole(user?.role?.slug);
  const hideDspMobileMenu = isDsp && isPhoneLayout;
  const matchExactPath = (path: string) =>
    Boolean(matchPath({ path, end: true }, pathname));
  const showDspAddShift =
    isDsp &&
    (matchExactPath(ROUTES.HOME_VISIT.path) ||
      matchExactPath(ROUTES.DSP_FULL_SCHEDULE.path) ||
      matchExactPath(ROUTES.DSP_SHIFT_LIST.path));
  const showDspTutorialGuide = isDsp;
  const tutorialUrl = getDspTutorialUrl();
  const isTutorialUrlConfigured = Boolean(tutorialUrl);
  const { isDark, toggle } = useTheme();
  const themeToggleLabel = isDark ? t('switchToLight') : t('switchToDark');

  useEffect(() => {
    if (!showDspTutorialGuide || !user?.token) {
      setShouldAnimateTutorialRipple(false);
      return;
    }

    const countedToken = sessionStorage.getItem(DSP_TUTORIAL_RIPPLE_TOKEN_KEY);
    const currentCount = Number(
      localStorage.getItem(DSP_TUTORIAL_RIPPLE_COUNT_KEY) ?? 0
    );
    const nextCount =
      countedToken === user.token ? currentCount : currentCount + 1;

    if (countedToken !== user.token) {
      localStorage.setItem(DSP_TUTORIAL_RIPPLE_COUNT_KEY, String(nextCount));
      sessionStorage.setItem(DSP_TUTORIAL_RIPPLE_TOKEN_KEY, user.token);
    }

    setShouldAnimateTutorialRipple(
      nextCount > 0 && nextCount <= MAX_DSP_TUTORIAL_RIPPLE_LOGINS
    );
  }, [showDspTutorialGuide, user?.token]);

  const openTutorial = () => {
    if (!tutorialUrl) {
      toast.error(t('tutorial.linkNotConfigured'));
      return;
    }

    window.open(tutorialUrl, '_blank', 'noopener,noreferrer');
  };

  const copyTutorialLink = async () => {
    if (!tutorialUrl) {
      toast.error(t('tutorial.linkNotConfigured'));
      return;
    }

    try {
      await navigator.clipboard.writeText(tutorialUrl);
      setHasCopiedTutorialLink(true);
      toast.success(t('tutorial.linkCopied'));
    } catch {
      toast.error(t('tutorial.copyFailed'));
    }
  };

  const renderDspTutorialButton = () => {
    if (!showDspTutorialGuide) return null;

    return (
      <Tooltip
        content={<>{t('tutorial.tooltip')}</>}
        placement="top"
        disable={isTutorialModalOpen || isCompactHeader}
      >
        <span className="inline-flex">
          <button
            type="button"
            aria-label={t('tutorial.ariaOpen')}
            onClick={(event) => {
              event.currentTarget.blur();
              setIsTutorialModalOpen(true);
            }}
            // className={clsx(
            //   'relative inline-flex cursor-pointer items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/15 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
            //   compact ? 'h-7 w-7' : 'h-8 w-8'
            // )}
            className="relative inline-flex cursor-pointer items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-primary/15 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 size-8 xl:size-[28px]"
          >
            {shouldAnimateTutorialRipple && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/20" />
            )}
            <span
              // className={clsx(
              //   'relative inline-flex items-center justify-center rounded-full bg-primary text-white',
              //   compact ? 'h-5 w-5 p-[2px]' : 'h-6.5 w-6.5'
              // )}
              className="relative inline-flex items-center justify-center rounded-full bg-primary text-white size-full"
            >
              <Icon
                name="info"
                strokeWidth="2"
                className="icon-wrapper size-full relative top-[0.5px] stroke-white"
              />
            </span>
          </button>
        </span>
      </Tooltip>
    );
  };

  const renderCareAvailabilityModal = () =>
    isDsp ? (
      <CareAvailabilityModal
        isOpen={isCareAvailabilityOpen}
        onClose={() => setIsCareAvailabilityOpen(false)}
        mode="persist"
      />
    ) : null;

  const renderDspTutorialModal = () =>
    showDspTutorialGuide ? (
      <Modal
        isOpen={isTutorialModalOpen}
        onClose={() => setIsTutorialModalOpen(false)}
        title={t('tutorial.modalTitle')}
        width="sm"
        parentTitleInnerClassName="flex items-center justify-between"
        titleClassName="text-[18px]! sm:text-[20px]!"
        footer={
          <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
            <button
              type="button"
              onClick={copyTutorialLink}
              disabled={!isTutorialUrlConfigured}
              className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-success500`}
            >
              <span className="inline-block">
                {hasCopiedTutorialLink
                  ? t('tutorial.copied')
                  : t('tutorial.copyLink')}
              </span>
            </button>

            <button
              type="button"
              onClick={openTutorial}
              disabled={!isTutorialUrlConfigured}
              className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto`}
            >
              <span className="inline-block">{t('tutorial.openTutorial')}</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-sm leading-6 text-muted-foreground">
          <div className="rounded-[12px] border border-mediumDarkBorder bg-grey100 p-3 text-grey500 dark:bg-base500 dark:border-base200">
            <p className="text-[14px] font-semibold text-grey500">
              {t('tutorial.introTitle')}
            </p>
            <p className="text-[12px] leading-5">{t('tutorial.introBody')}</p>
          </div>

          <div>
            <h4 className="text-[14px] font-semibold text-grey500">
              {t('tutorial.coversTitle')}
            </h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] text-grey400">
              <li>{t('tutorial.coversItem1')}</li>
              <li>{t('tutorial.coversItem2')}</li>
              <li>{t('tutorial.coversItem3')}</li>
            </ul>
          </div>

          <div>
            <h4 className="text-[14px] font-semibold text-grey500">
              {t('tutorial.howToUseTitle')}
            </h4>
            <p className="text-[14px] text-grey400 mt-1">
              {t('tutorial.howToUseBody')}
            </p>
          </div>

          <div className="rounded-[12px] border border-mediumDarkBorder bg-grey100 p-3 text-grey500 dark:bg-base500 dark:border-base200">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-grey500">
              {t('tutorial.linkLabel')}
            </p>
            <p className="break-all text-sm font-medium text-grey400">
              {tutorialUrl || t('tutorial.notConfigured')}
            </p>
          </div>

          {!isTutorialUrlConfigured && (
            <p className="text-[12px] font-medium text-red">
              {t('tutorial.urlNotConfigured')}
            </p>
          )}
        </div>
      </Modal>
    ) : null;

  if (isCompactHeader) {
    return (
      <>
        <div className="flex min-w-0 items-center gap-2 py-2 pl-2 pr-2 sm:px-5">
          {isDsp ? <DspActiveShiftHeaderBar slot="leading" compact /> : null}
          {!hideDspMobileMenu ? (
            <Icon
              name="mobiletoggle"
              className="size-7 shrink-0 stroke-foreground"
              onClick={toggleSidebar}
            />
          ) : null}
          <CompactHeaderScroller>
            {isDsp ? <DspActiveShiftHeaderBar slot="trailing" compact /> : null}
            <span data-header-scroll-item="" className="inline-flex shrink-0">
              <LanguageSwitcher compact />
            </span>
            {showDspTutorialGuide ? (
              <span data-header-scroll-item="" className="inline-flex shrink-0">
                {renderDspTutorialButton()}
              </span>
            ) : null}
            <span data-header-scroll-item="" className="inline-flex shrink-0">
              <Tooltip content={<>{themeToggleLabel}</>} placement="top">
                <span className="inline-block shrink-0">
                  <Icon
                    onClick={toggle}
                    stroke="#D49500"
                    name={isDark ? 'moon' : 'sun'}
                    className="icon-wrapper size-7"
                  />
                </span>
              </Tooltip>
            </span>
            <span data-header-scroll-item="" className="inline-flex shrink-0">
              <Tooltip content={<>{t('whatsNew')}</>} placement="top">
                <span className="inline-block shrink-0 cursor-pointer">
                  <Icon
                    onClick={() => navigate(ROUTES.WHATS_NEW.path)}
                    name="staroutline"
                    strokeWidth="2"
                    className="icon-wrapper size-6 stroke-grey500 dark:stroke-[#ffffff]"
                  />
                </span>
              </Tooltip>
            </span>
            <span data-header-scroll-item="" className="inline-flex shrink-0">
              <NotificationBell hasUnread={hasUnread} iconClassName="size-7" />
            </span>
            {showDspAddShift ? (
              <span data-header-scroll-item="" className="inline-flex shrink-0">
                <Button
                  variant="outline"
                  title={t('requestTimeCardAdjustment')}
                  className={clsx(dspHeaderTimeCardClass, '')}
                  parentClassName="!hidden md:!inline-flex"
                  onClick={() => setAdjustmentModalOpen(true)}
                />
              </span>
            ) : null}
            {isFamily ? (
              <span data-header-scroll-item="" className="inline-flex shrink-0">
                <FamilyAssignedClientHeaderBar compact />
              </span>
            ) : null}
            {isDsp ? (
              <span data-header-scroll-item="" className="inline-flex shrink-0">
                <button
                  type="button"
                  className={clsx(
                    dspCareAvailabilityButtonClass,
                    'cursor-pointer whitespace-nowrap'
                  )}
                  onClick={() => setIsCareAvailabilityOpen(true)}
                >
                  Update Care Availability
                </button>
              </span>
            ) : null}
            <span data-header-scroll-item="" className="inline-flex shrink-0">
              <div
                className="ml-[6px] flex size-9 shrink-0 items-center justify-center rounded-full bg-mobileProfileBg"
                title={profileName}
                onClick={() => navigate(ROUTES.PROFILE_SETTINGS.path)}
              >
                {profileInitials ? (
                  <span className="inline-block text-sm leading-3 font-normal text-[#ffffff]">
                    {profileInitials}
                  </span>
                ) : (
                  <Icon
                    name="userRound"
                    className="icon-wrapper size-5 stroke-[#ffffff]"
                  />
                )}
              </div>
            </span>
          </CompactHeaderScroller>
        </div>
        {showDspAddShift ? (
          <RequestTimeCardAdjustmentModal
            isOpen={adjustmentModalOpen}
            onClose={() => setAdjustmentModalOpen(false)}
          />
        ) : null}
        {renderDspTutorialModal()}
        {renderCareAvailabilityModal()}
      </>
    );
  }

  return (
    <>
      <div className="flex min-w-0 flex-nowrap items-center gap-2 px-3 py-1 sm:px-5 dark:bg-base500">
        <div className="inline-flex shrink-0 items-center gap-2 sm:gap-3">
          {isDsp ? <DspActiveShiftHeaderBar slot="leading" /> : null}
          {pageTitle ? (
            <h1 className="whitespace-nowrap text-[18px] font-semibold leading-6 text-blackdark sm:text-lg dark:text-[#ffffff]">
              {pageTitle}
            </h1>
          ) : null}
        </div>
        <div className="ml-auto flex min-w-0 flex-1 flex-nowrap items-center justify-end gap-2 overflow-x-auto overflow-y-hidden sm:gap-5 xl:gap-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {isDsp ? <DspActiveShiftHeaderBar slot="trailing" /> : null}
          <LanguageSwitcher className="order-first" />
          {renderDspTutorialButton()}
          <Tooltip content={<>{themeToggleLabel}</>} placement="top">
            <span className="inline-block cursor-pointer">
              <Icon
                onClick={toggle}
                stroke="#D49500"
                name={isDark ? 'moon' : 'sun'}
                className="icon-wrapper size-[26px]!"
              />
            </span>
          </Tooltip>
          <Tooltip content={<>{t('whatsNew')}</>} placement="top">
            <span className="inline-block cursor-pointer">
              <Icon
                onClick={() => navigate(ROUTES.WHATS_NEW.path)}
                name="staroutline"
                strokeWidth="2"
                className="icon-wrapper size-[26px]! stroke-grey500 dark:stroke-[#ffffff]"
              />
            </span>
          </Tooltip>
          <NotificationBell
            hasUnread={hasUnread}
            iconClassName="size-[26px]!"
          />
          {showDspAddShift && (
            <Button
              variant="outline"
              title={t('requestTimeCardAdjustment')}
              className={dspHeaderTimeCardClass}
              onClick={() => setAdjustmentModalOpen(true)}
            />
          )}
          {isFamily ? (
            <div className="hidden shrink-0 md:block lg:hidden">
              <FamilyAssignedClientHeaderBar />
            </div>
          ) : null}
          <div
            className="relative flex items-center gap-3 bg-card border border-lightBorder rounded-[10px] py-1.5 px-3 sm:px-3.5 cursor-pointer transition-colors dark:border-transparent dark:bg-transparent"
            onClick={() => navigate(ROUTES.PROFILE_SETTINGS.path)}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-grey100 dark:bg-[linear-gradient(307.44deg,_#ff9966_13.15%,_#e8784a_85.94%)] dark:text-[#ffffff]">
                {profileImageUrl ? (
                  <img
                    src={profileImageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : profileInitials ? (
                  <h6 className="text-[12px] leading-3 font-normal text-base100 dark:text-[#ffffff]">
                    {profileInitials}
                  </h6>
                ) : (
                  <Icon
                    name="userRound"
                    className="icon-wrapper size-4 stroke-base100 dark:stroke-[#ffffff]"
                  />
                )}
              </div>
              <div className="hidden lg:flex min-w-0 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <TruncatedTextWithTooltip
                    text={profileName}
                    maxWidthClass="max-w-[10rem]"
                    placement="bottom"
                    className="text-[14px] leading-4 font-medium text-blackdark dark:text-[#ffffff]"
                  />
                  <span
                    aria-hidden
                    className="shrink-0 text-[12px] leading-4 text-Graydark dark:text-[#ffffff]/70"
                  >
                    |
                  </span>
                  <span className="shrink-0 text-[12px] leading-4 font-normal text-Graydark dark:text-[#ffffff]">
                    {t('role')}:
                  </span>
                  <TruncatedTextWithTooltip
                    text={profileRole}
                    maxWidthClass="max-w-[8rem]"
                    placement="bottom"
                    className="text-[12px] leading-4 font-normal text-Graydark dark:text-[#ffffff]"
                  />
                </div>
                {isDsp ? (
                  <button
                    type="button"
                    className={clsx(
                      dspCareAvailabilityButtonClass,
                      'cursor-pointer'
                    )}
                    onClick={(event) => {
                      event.stopPropagation();
                      setIsCareAvailabilityOpen(true);
                    }}
                  >
                    Update Care Availability
                  </button>
                ) : null}
                {isFamily ? (
                  <FamilyAssignedClientHeaderBar variant="profileLine" />
                ) : null}
              </div>
            </div>
            <Icon
              name="chevronDown"
              strokeWidth="2"
              className="size-4 transition-all duration-300 ease-in-out stroke-grey500 dark:stroke-[#ffffff]"
            />
          </div>
        </div>
      </div>
      {showDspAddShift ? (
        <RequestTimeCardAdjustmentModal
          isOpen={adjustmentModalOpen}
          onClose={() => setAdjustmentModalOpen(false)}
        />
      ) : null}
      {renderDspTutorialModal()}
      {renderCareAvailabilityModal()}
    </>
  );
};

export default Header;
