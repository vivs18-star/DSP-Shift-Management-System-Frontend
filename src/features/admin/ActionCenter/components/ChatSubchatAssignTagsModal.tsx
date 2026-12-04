import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { patientRepository } from '@api/repositories/patient';
import { userRepository } from '@api/repositories/user';
import { USER_ROLE } from '@api/types/user.dto';
import { showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  chatApi,
  type ChatThreadTagItem,
  type ChatThreadTagsPayload
} from '@/api/chat';
import { UserDTO } from '@/api/types/user.dto';
import Icon, { type IconNameType } from '@/lib/Common/Icon';

import {
  chatModalFooterButtonsClassName,
  chatModalFooterClassName,
  chatModalHeaderActionsClassName,
  chatModalOverlayClassName,
  chatModalPrimaryButtonClassName,
  chatModalSecondaryButtonClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName,
  chatSubchatTagsCategoryIconClassName,
  chatSubchatTagsCategoryRowClassName,
  chatSubchatTagsCloseButtonClassName,
  chatSubchatTagsModalHeaderIconClassName,
  chatSubchatTagsModalShellClassName
} from '../utils/chatModalStyles';

type ChatSubchatAssignTagsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  threadId: string;
  initialTags: ChatThreadTagItem[];
  onSaved: (tags: ChatThreadTagItem[]) => void;
};

function tagsToFormState(tags: ChatThreadTagItem[]): ChatThreadTagsPayload {
  return {
    userIds: tags.filter((t) => t.kind === 'User').map((t) => t.id),
    dspUserIds: tags.filter((t) => t.kind === 'Dsp').map((t) => t.id),
    clientIds: tags.filter((t) => t.kind === 'Client').map((t) => t.id),
    counties: tags.filter((t) => t.kind === 'County').map((t) => t.id)
  };
}

function isDspUser(user: Partial<UserDTO>): boolean {
  const slug = user.role?.slug?.toUpperCase();
  if (slug) return slug === USER_ROLE.DSP;
  return user.role?.name?.trim().toUpperCase() === USER_ROLE.DSP;
}

function withSavedTags(
  options: OptionTypeGlobal[],
  savedTags: ChatThreadTagItem[],
  kind: ChatThreadTagItem['kind']
): OptionTypeGlobal[] {
  const known = new Set(options.map((opt) => opt.value));
  const missing = savedTags
    .filter((tag) => tag.kind === kind && !known.has(tag.id))
    .map((tag) => ({ value: tag.id, label: tag.label }));
  return missing.length > 0 ? [...options, ...missing] : options;
}

function toMultiValue(
  ids: string[],
  options: OptionTypeGlobal[]
): OptionTypeGlobal[] {
  const set = new Set(ids);
  return options.filter((opt) => set.has(opt.value));
}

type TagCategoryRowProps = {
  title: string;
  icon: IconNameType;
  children: ReactNode;
};

function TagCategoryRow({ title, icon, children }: TagCategoryRowProps) {
  return (
    <div className={clsx(chatSubchatTagsCategoryRowClassName, 'min-w-0 h-full')}>
      <div className="flex w-full items-center gap-2.5 px-3 py-2.5">
        <span className={chatSubchatTagsCategoryIconClassName} aria-hidden>
          <Icon name={icon} className="icon-wrapper h-4 w-4" />
        </span>
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-foreground">
          {title}
        </p>
      </div>
      <div className="border-t border-border px-3 pb-3 pt-3">{children}</div>
    </div>
  );
}

const ChatSubchatAssignTagsModal = ({
  isOpen,
  onClose,
  threadId,
  initialTags,
  onSaved
}: ChatSubchatAssignTagsModalProps) => {
  const { t } = useTranslation('actionCenter');
  const [form, setForm] = useState<ChatThreadTagsPayload>(() =>
    tagsToFormState(initialTags)
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(tagsToFormState(initialTags));
    }
  }, [initialTags, isOpen]);

  const { data: scopedOptions, isLoading: scopeLoading } = useQuery({
    queryKey: ['chat', 'subchat-tag-options', 'scope', threadId],
    queryFn: () => chatApi.getThreadTagOptions(threadId),
    enabled: isOpen,
    staleTime: 0
  });

  const isRestricted = scopedOptions?.restricted === true;
  const loadFullLists = isOpen && Boolean(scopedOptions) && !isRestricted;

  const { data: userRows = [], isLoading: fullUsersLoading } = useQuery({
    queryKey: ['chat', 'subchat-tag-options', 'users'],
    queryFn: async () => {
      const response = await userRepository.getUserChatList<UserDTO>({
        page: 1,
        limit: 200
      });
      return response?.data?.rows ?? [];
    },
    enabled: loadFullLists,
    staleTime: 60_000
  });

  const { data: clientRows = [], isLoading: fullClientsLoading } = useQuery({
    queryKey: ['chat', 'subchat-tag-options', 'clients'],
    queryFn: async () => {
      const response = await patientRepository.getPatientList({
        page: 1,
        limit: 200
      });
      const page = response.data?.data;
      return page?.rows ?? [];
    },
    enabled: loadFullLists,
    staleTime: 60_000
  });

  const usersLoading = scopeLoading || (loadFullLists && fullUsersLoading);
  const clientsLoading = scopeLoading || (loadFullLists && fullClientsLoading);

  const userOptions = useMemo((): OptionTypeGlobal[] => {
    if (isRestricted) {
      return withSavedTags(scopedOptions?.users ?? [], initialTags, 'User');
    }
    return userRows
      .filter((user) => !isDspUser(user))
      .map((user) => {
        const label =
          `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
          user.email ||
          user.id!;
        return { value: user.id!, label };
      });
  }, [initialTags, isRestricted, scopedOptions, userRows]);

  const dspOptions = useMemo((): OptionTypeGlobal[] => {
    if (isRestricted) {
      return withSavedTags(scopedOptions?.dsps ?? [], initialTags, 'Dsp');
    }
    return userRows
      .filter(isDspUser)
      .map((user) => {
        const label =
          `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
          user.email ||
          user.id!;
        return { value: user.id!, label };
      });
  }, [initialTags, isRestricted, scopedOptions, userRows]);

  useEffect(() => {
    if (!isOpen || dspOptions.length === 0) return;
    const dspIds = new Set(dspOptions.map((opt) => opt.value));
    setForm((prev) => {
      const misfiled = prev.userIds.filter((id) => dspIds.has(id));
      if (misfiled.length === 0) return prev;
      return {
        ...prev,
        userIds: prev.userIds.filter((id) => !dspIds.has(id)),
        dspUserIds: Array.from(new Set([...prev.dspUserIds, ...misfiled]))
      };
    });
  }, [dspOptions, isOpen]);

  const clientOptions = useMemo((): OptionTypeGlobal[] => {
    if (isRestricted) {
      return withSavedTags(scopedOptions?.clients ?? [], initialTags, 'Client');
    }
    return clientRows.map((client) => {
      const label =
        `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() ||
        client.id;
      return { value: client.id, label };
    });
  }, [clientRows, initialTags, isRestricted, scopedOptions]);

  const countyOptions = useMemo((): OptionTypeGlobal[] => {
    // Counties are always sourced from participant profiles (via the API),
    // for both restricted and unrestricted threads. We only fall back to
    // already-saved tags to keep previously tagged counties visible even
    // if the participant profile was later changed.
    return withSavedTags(
      scopedOptions?.counties ?? [],
      initialTags,
      'County'
    );
  }, [initialTags, scopedOptions?.counties]);

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const result = await chatApi.updateThreadTags(threadId, form);
      showToast(t('chat.subchatTagsSaved'), 'SUCCESS');
      onSaved(result.tags);
      onClose();
    } catch {
      showToast(t('chat.subchatTagsSaveFailed'), 'ERROR');
    } finally {
      setIsSaving(false);
    }
  };

  const optionsLoading = usersLoading || clientsLoading;

  const modalTitle = (
    <div className={chatModalTitleLayoutClassName}>
      <div className={chatModalTitleContentClassName}>
        <span className={chatSubchatTagsModalHeaderIconClassName} aria-hidden>
          <Icon name="tag" className="icon-wrapper h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-6 text-foreground sm:text-base">
            {t('chat.assignSubchatTagsTitle')}
          </p>
          <p className="text-xs font-normal leading-normal text-muted-foreground">
            {t('chat.assignSubchatTagsSubtitle')}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        <button
          type="button"
          onClick={onClose}
          className={chatSubchatTagsCloseButtonClassName}
          aria-label={t('common:buttons.cancel')}
        >
          <Icon
            name="close"
            className="icon-wrapper h-3.5 w-3.5 text-muted-foreground"
          />
        </button>
      </div>
    </div>
  );

  const modalFooter = (
    <div className={chatModalFooterButtonsClassName}>
      <Button
        variant="outline"
        onClick={onClose}
        isDisabled={isSaving}
        className={chatModalSecondaryButtonClassName}
      >
        {t('common:buttons.cancel')}
      </Button>
      <Button
        variant="filled"
        onClick={() => void handleSave()}
        isDisabled={isSaving || optionsLoading}
        className={chatModalPrimaryButtonClassName}
      >
        {t('common:buttons.save')}
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton
      title={modalTitle}
      width="custom"
      parentClassName={chatModalOverlayClassName}
      className={chatSubchatTagsModalShellClassName}
      parentTitleClassName={chatModalTitleClassName}
      parentTitleInnerClassName="flex items-start"
      modalBodyRGClassName="overflow-y-auto"
      footer={modalFooter}
      footerClassName={chatModalFooterClassName}
    >
      <div className="grid grid-cols-1 gap-3 pb-1 sm:grid-cols-2">
        <TagCategoryRow title={t('chat.subchatTagFieldUsers')} icon="userRound">
          <Select
            isMulti
            portalRootId
            options={userOptions}
            value={toMultiValue(form.userIds, userOptions)}
            onChange={(selected) => {
              const values = (selected as OptionTypeGlobal[] | null) ?? [];
              setForm((prev) => ({
                ...prev,
                userIds: values.map((v) => v.value)
              }));
            }}
            placeholder={t('chat.subchatTagFieldPlaceholder')}
            isLoading={usersLoading}
            closeMenuOnSelect={false}
            parentClassName="min-w-0"
          />
        </TagCategoryRow>
        <TagCategoryRow title={t('chat.subchatTagFieldDsps')} icon="userstar">
          <Select
            isMulti
            portalRootId
            options={dspOptions}
            value={toMultiValue(form.dspUserIds, dspOptions)}
            onChange={(selected) => {
              const values = (selected as OptionTypeGlobal[] | null) ?? [];
              setForm((prev) => ({
                ...prev,
                dspUserIds: values.map((v) => v.value)
              }));
            }}
            placeholder={t('chat.subchatTagFieldPlaceholder')}
            isLoading={usersLoading}
            closeMenuOnSelect={false}
            parentClassName="min-w-0"
          />
        </TagCategoryRow>
        <TagCategoryRow
          title={t('chat.subchatTagFieldClients')}
          icon="messageSquareMore"
        >
          <Select
            isMulti
            portalRootId
            options={clientOptions}
            value={toMultiValue(form.clientIds, clientOptions)}
            onChange={(selected) => {
              const values = (selected as OptionTypeGlobal[] | null) ?? [];
              setForm((prev) => ({
                ...prev,
                clientIds: values.map((v) => v.value)
              }));
            }}
            placeholder={t('chat.subchatTagFieldPlaceholder')}
            isLoading={clientsLoading}
            closeMenuOnSelect={false}
            parentClassName="min-w-0"
          />
        </TagCategoryRow>
        <TagCategoryRow title={t('chat.subchatTagFieldCounties')} icon="search">
          <Select
            isMulti
            portalRootId
            options={countyOptions}
            value={toMultiValue(form.counties, countyOptions)}
            onChange={(selected) => {
              const values = (selected as OptionTypeGlobal[] | null) ?? [];
              setForm((prev) => ({
                ...prev,
                counties: values.map((v) => v.value)
              }));
            }}
            placeholder={t('chat.subchatTagFieldPlaceholder')}
            isSearchable
            isLoading={scopeLoading}
            closeMenuOnSelect={false}
            parentClassName="min-w-0"
          />
        </TagCategoryRow>
      </div>
    </Modal>
  );
};

export default ChatSubchatAssignTagsModal;
