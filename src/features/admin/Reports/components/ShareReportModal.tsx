import { useEffect, useMemo, useState } from 'react';

import { useGetRoles } from '@api/roles';
import { UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import type { PaginatedData } from '@api/types';
import type { SavedReportDTO } from '@api/types/savedReport.dto';

type ShareReportModalProps = {
  report: SavedReportDTO | null;
  isOpen: boolean;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (userIds: string[], roleIds: string[]) => void;
};

const ShareReportModal = ({
  report,
  isOpen,
  isSaving,
  onClose,
  onSave
}: ShareReportModalProps) => {
  const { t } = useTranslation('reports');
  const { data: rolesData } = useGetRoles();
  const { data: usersData } = useGetUserList<UserDTO>({
    limit: 500,
    page: 1
  });

  const roleOptions = useMemo<OptionTypeGlobal[]>(
    () =>
      (Array.isArray(rolesData) ? rolesData : (rolesData?.data ?? [])).map(
        (role) => ({
          value: role.id,
          label: role.name
        })
      ),
    [rolesData]
  );

  const userOptions = useMemo<OptionTypeGlobal[]>(() => {
    const rows =
      (usersData as PaginatedData<UserDTO> | undefined)?.rows ??
      (usersData as { rows?: UserDTO[] } | undefined)?.rows ??
      [];
    return rows
      .filter((user) => user.id)
      .map((user) => ({
        value: user.id as string,
        label: combineName({ names: [user.firstName, user.lastName] })
      }));
  }, [usersData]);

  const [selectedUsers, setSelectedUsers] = useState<OptionTypeGlobal[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<OptionTypeGlobal[]>([]);

  useEffect(() => {
    if (!report) return;
    setSelectedUsers(
      userOptions.filter((option) =>
        report.shares.some(
          (share) =>
            share.targetType === 'USER' && share.targetId === option.value
        )
      )
    );
    setSelectedRoles(
      roleOptions.filter((option) =>
        report.shares.some(
          (share) =>
            share.targetType === 'ROLE' && share.targetId === option.value
        )
      )
    );
  }, [report, roleOptions, userOptions]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('share.title')}
      width="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            title={t('share.save')}
            isLoading={isSaving}
            onClick={() =>
              onSave(
                selectedUsers.map((option) => option.value),
                selectedRoles.map((option) => option.value)
              )
            }
          />
        </div>
      }
    >
      <p className="text-sm text-muted-foreground mb-4">{t('share.hint')}</p>
      <div className="flex flex-col gap-4">
        <Select
          label={t('share.users')}
          isMulti
          options={userOptions}
          value={selectedUsers}
          onChange={(value) =>
            setSelectedUsers((value as OptionTypeGlobal[]) ?? [])
          }
        />
        <Select
          label={t('share.roles')}
          isMulti
          options={roleOptions}
          value={selectedRoles}
          onChange={(value) =>
            setSelectedRoles((value as OptionTypeGlobal[]) ?? [])
          }
        />
      </div>
    </Modal>
  );
};

export default ShareReportModal;
