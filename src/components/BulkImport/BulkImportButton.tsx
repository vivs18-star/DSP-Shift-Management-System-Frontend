import { useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

import BulkImportModal from './BulkImportModal';

import type { BulkImportEntity } from '@api/types/bulkImport.dto';

/** The backend bulk-import routes are restricted to these roles. */
export const BULK_IMPORT_ROLES: readonly string[] = [
  USER_ROLE.ADMIN,
  USER_ROLE.SUPERADMIN
];

export const canUseBulkImport = (roleSlug: string | undefined | null) =>
  Boolean(roleSlug && BULK_IMPORT_ROLES.includes(roleSlug.toUpperCase()));

interface BulkImportButtonProps {
  entity: BulkImportEntity;
  /** The section's own create permission (backend checks the same RBAC right). */
  canCreate: boolean;
  parentClassName?: string;
}

/** "Import" toolbar button for an admin section; opens the bulk CSV import dialog. */
const BulkImportButton = ({
  entity,
  canCreate,
  parentClassName = 'shrink-0'
}: BulkImportButtonProps) => {
  const { t } = useTranslation('common');
  const user = useAppSelector(currentUser);
  const [isOpen, setIsOpen] = useState(false);

  if (!canCreate || !canUseBulkImport(user?.role?.slug as string | undefined)) {
    return null;
  }

  return (
    <>
      <Button
        title={t('bulkImport.button')}
        variant="outline"
        onClick={() => setIsOpen(true)}
        icon={<Icon name="upload" className="h-4 w-4" />}
        isIconFirst
        className="rounded-xl"
        parentClassName={parentClassName}
      />
      {isOpen && (
        <BulkImportModal
          isOpen
          onClose={() => setIsOpen(false)}
          entity={entity}
        />
      )}
    </>
  );
};

export default BulkImportButton;
