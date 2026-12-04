import { useUpdateVisit } from '@api/newShift';
import { visitsQueryKeyMap } from '@api/common/visits.queryKey';
import { getStartOfToday, isDateOnOrAfterToday } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import Modal from '@lib/Common/Modal';
import { useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface EditDateOfServiceModalProps {
  isOpen: boolean;
  shiftId: string | null;
  initialDateIso: string;
  onClose: () => void;
}

const EditDateOfServiceModal = ({
  isOpen,
  shiftId,
  initialDateIso,
  onClose
}: EditDateOfServiceModalProps) => {
  const { t } = useTranslation(['users', 'common']);
  const [editingDate, setEditingDate] = useState(initialDateIso);
  const queryClient = useQueryClient();
  const { mutateAsync: updateVisit, isPending: isSaving } = useUpdateVisit();

  useEffect(() => {
    if (isOpen) {
      setEditingDate(initialDateIso);
    }
  }, [initialDateIso, isOpen]);

  const handleSave = async () => {
    if (!shiftId || !editingDate) return;
    try {
      await updateVisit({
        id: shiftId,
        data: { dateOfService: editingDate }
      });
      await queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
      onClose();
    } catch {
      // API layer may toast errors
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('modals.completedShifts.editDateOfServiceTitle')}
      width="sm"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
            className="rounded-10px font-semibold! px-6"
          />
          <Button
            variant="filled"
            title={t('common:buttons.save')}
            onClick={handleSave}
            isDisabled={!editingDate || isSaving}
            className="rounded-10px font-semibold! px-6"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4 py-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted-foreground leading-5">
            {t('modals.completedShifts.dateOfService')}
          </span>
          <CustomDatePicker
            selected={
              editingDate ? moment(editingDate, 'YYYY-MM-DD').toDate() : null
            }
            onChange={(date) => {
              if (!date) return;
              const parsed = date instanceof Date ? date : new Date(date);
              if (!isDateOnOrAfterToday(parsed)) return;
              setEditingDate(moment(parsed).format('YYYY-MM-DD'));
            }}
            placeholderText={t('modals.completedShifts.selectDate')}
            dateFormat="MM/dd/yyyy"
            minDate={getStartOfToday()}
            filterDate={isDateOnOrAfterToday}
            showIcon={true}
            label=""
          />
        </div>
      </div>
    </Modal>
  );
};

export default EditDateOfServiceModal;
