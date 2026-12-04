import React, { useEffect, useMemo, useState } from 'react';

import { groupQueryKeyMap } from '@api/common/group.queryKey';
import { useGetGroupById, useCreateGroup, useUpdateGroup } from '@api/group';
import { GroupMemberDTO, GroupDTO } from '@api/types/group.dto';
import { UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatRoleDisplayName } from '@/helper/roleDisplayName';
import { GroupSchema, type GroupSchemaType } from '@/schema/groupSchema';

interface GroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId?: string | null;
}

const GroupModal: React.FC<GroupModalProps> = ({
  isOpen,
  onClose,
  groupId
}) => {
  const { t } = useTranslation(['groups', 'common']);
  const queryClient = useQueryClient();
  const isEditMode = !!groupId;

  const statusOptions = useMemo(
    () => [
      { label: t('statusActive'), value: 'active' },
      { label: t('statusInactive'), value: 'inactive' }
    ],
    [t]
  );

  const { data: groupData, isLoading: isGroupLoading } = useGetGroupById(
    groupId || '',
    isEditMode && isOpen
  );

  const { mutateAsync: createGroup, isPending: isCreating } = useCreateGroup();
  const { mutateAsync: updateGroup, isPending: isUpdating } = useUpdateGroup(
    groupId || ''
  );

  const isPending = isCreating || isUpdating;

  const [memberSearch, setMemberSearch] = useState('');
  const [showMemberDropdown, setShowMemberDropdown] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<GroupMemberDTO[]>([]);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLDivElement>(null);

  const { data: usersData, isLoading: isLoadingUsers } =
    useGetUserList<UserDTO>({
      page: 1,
      limit: 50,
      search: memberSearch,
      excludeSelf: 'false'
    });

  const usersList = React.useMemo(() => {
    if (!usersData) return [];
    if (Array.isArray(usersData)) return usersData as unknown as UserDTO[];
    return (usersData.rows || []) as UserDTO[];
  }, [usersData]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors }
  } = useForm<GroupSchemaType>({
    resolver: yupResolver(GroupSchema) as Resolver<GroupSchemaType>,
    context: { isCreate: !isEditMode },
    defaultValues: {
      name: '',
      description: '',
      status: 'active',
      memberIds: []
    }
  });

  useEffect(() => {
    if (isEditMode && groupData) {
      const group = groupData as unknown as GroupDTO;
      reset({
        name: group.name || '',
        description: group.description || '',
        status: group.status || 'active',
        memberIds: (group.members || []).map((m: GroupMemberDTO) => m.userId)
      });
      setSelectedMembers(group.members || []);
    } else if (!isEditMode && isOpen) {
      reset({
        name: '',
        description: '',
        status: 'active',
        memberIds: []
      });
      setSelectedMembers([]);
    }
  }, [groupData, isEditMode, isOpen, reset]);

  useEffect(() => {
    if (!isOpen) {
      setMemberSearch('');
      setShowMemberDropdown(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!showMemberDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        dropdownRef.current?.contains(target) ||
        inputRef.current?.contains(target)
      ) {
        return;
      }
      setShowMemberDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMemberDropdown]);

  const onSubmit = async (data: GroupSchemaType) => {
    try {
      const payload = {
        name: data.name,
        description: data.description || undefined,
        status: data.status,
        memberIds: data.memberIds || []
      };

      if (isEditMode) {
        await updateGroup(payload);
      } else {
        await createGroup(payload);
      }

      queryClient.invalidateQueries({
        queryKey: groupQueryKeyMap.groupList({})
      });
      if (isEditMode && groupId) {
        queryClient.invalidateQueries({
          queryKey: groupQueryKeyMap.getGroupById(groupId)
        });
      }
      reset();
      setSelectedMembers([]);
      onClose();
    } catch (error) {
      console.error('Error saving group:', error);
    }
  };

  const toggleMember = (user: UserDTO) => {
    const userId = user.id;
    const currentIds = selectedMembers.map((m) => m.userId);
    if (currentIds.includes(userId)) {
      const updated = selectedMembers.filter((m) => m.userId !== userId);
      setSelectedMembers(updated);
      setValue(
        'memberIds',
        updated.map((m) => m.userId),
        { shouldValidate: true, shouldDirty: true }
      );
    } else {
      const newMember: GroupMemberDTO = {
        userId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role ? { name: user.role.name, slug: user.role.slug } : null
      };
      const updated = [...selectedMembers, newMember];
      setSelectedMembers(updated);
      setValue(
        'memberIds',
        updated.map((m) => m.userId),
        { shouldValidate: true, shouldDirty: true }
      );
    }
  };

  const removeMember = (userId: string) => {
    const updated = selectedMembers.filter((m) => m.userId !== userId);
    setSelectedMembers(updated);
    setValue(
      'memberIds',
      updated.map((m) => m.userId),
      { shouldValidate: true, shouldDirty: true }
    );
  };

  const selectedIds = new Set(selectedMembers.map((m) => m.userId));

  const filteredUsers = usersList.filter(
    (u: UserDTO) =>
      !selectedIds.has(u.id) &&
      (u.firstName?.toLowerCase().includes(memberSearch.toLowerCase()) ||
        u.lastName?.toLowerCase().includes(memberSearch.toLowerCase()) ||
        u.email?.toLowerCase().includes(memberSearch.toLowerCase()))
  );

  const footer = (
    <div className="flex w-full items-center gap-4">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={onClose}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
      <Button
        variant="filled"
        title={isEditMode ? t('updateGroup') : t('createGroup')}
        isLoading={isPending}
        isDisabled={isPending || (isEditMode && isGroupLoading)}
        onClick={handleSubmit(onSubmit)}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? t('editGroup') : t('createNewGroup')}
      footer={footer}
      width="sm"
      className="rounded-20px"
    >
      <div className="flex flex-col gap-5">
        {isEditMode && isGroupLoading ? (
          <div className="relative min-h-[320px]">
            <SectionLoader className="bg-card/90" />
          </div>
        ) : (
          <>
            <InputField<GroupSchemaType>
              label={t('form.groupName')}
              placeholder={t('form.groupNamePlaceholder')}
              isRequired
              register={register}
              name="name"
              type="text"
              error={errors.name?.message}
            />

            <TextArea<GroupSchemaType>
              label={t('form.description')}
              placeholder={t('form.descriptionPlaceholder')}
              register={register}
              name="description"
              rows={3}
              error={errors.description?.message}
            />

            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('form.status')}
                  isRequired
                  options={statusOptions}
                  value={statusOptions.find((opt) => opt.value === field.value)}
                  onChange={(val: unknown) =>
                    field.onChange(
                      (val as { value: string } | null)?.value || 'active'
                    )
                  }
                  error={errors.status?.message}
                />
              )}
            />

            {/* Members Section */}
            <div>
              <label className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
                {t('form.membersCountLabel', { count: selectedMembers.length })}
                <span className="text-red-500 ml-1">*</span>
              </label>

              {selectedMembers.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {selectedMembers.map((member) => (
                    <div
                      key={member.userId}
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm"
                    >
                      <span>
                        {member.firstName} {member.lastName}
                      </span>
                      <Button
                        variant="none"
                        onClick={() => removeMember(member.userId)}
                        className="hover:text-primary/70 cursor-pointer"
                      >
                        <Icon name="close" className="icon-wrapper w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative" ref={inputRef}>
                <InputField
                  type="text"
                  placeholder={t('form.searchMembers')}
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  onFocus={() => setShowMemberDropdown(true)}
                  autoComplete="off"
                  icon="search"
                  iconFirst
                />

                {showMemberDropdown && (
                  <div
                    ref={dropdownRef}
                    className="absolute z-50 mt-1 w-full bg-card border border-border rounded-14px shadow-dropdown max-h-48 overflow-y-auto"
                  >
                    {isLoadingUsers ? (
                      <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                        {t('form.loadingUsers')}
                      </div>
                    ) : filteredUsers.length > 0 ? (
                      filteredUsers.map((user: UserDTO) => (
                        <Button
                          key={user.id}
                          variant="none"
                          onClick={() => toggleMember(user)}
                          className="px-4! py-3! text-left hover:bg-muted/50 flex items-center justify-between! transition-colors cursor-pointer"
                          parentClassName="w-full"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-muted-foreground truncate">
                              {user.firstName} {user.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">
                              {user.email}
                              {user.role &&
                                ` · ${formatRoleDisplayName(user.role.name, user.role.slug)}`}
                            </div>
                          </div>
                        </Button>
                      ))
                    ) : (
                      <div className="px-4 py-3 text-sm text-muted-foreground">
                        {t('form.noUsersFound')}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {errors.memberIds?.message ? (
                <p className="mt-1.5 text-xs text-red-500">
                  {t('form.membersMin', {
                    defaultValue: String(errors.memberIds.message)
                  })}
                </p>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default GroupModal;
