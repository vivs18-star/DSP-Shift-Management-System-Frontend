import { useMemo, useState } from 'react';

import { formatTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import type { LocalShiftMedicalProfessionalVisit } from '@/db/shiftMedicalProfessionalVisit';

import AddMedicalProfessionalVisitModal from './AddMedicalProfessionalVisitModal';

import type { MedicalProfessionalType } from '@api/types/shiftMedicalProfessionalVisit.dto';

type MedicalProfessionalVisitsSectionProps = {
  entries: LocalShiftMedicalProfessionalVisit[];
  disabled?: boolean;
  onAdd: (input: {
    professionalType: MedicalProfessionalType;
    otherProfessionalType?: string;
    visitedAt: string;
    reason: string;
  }) => Promise<unknown>;
};

const MedicalProfessionalVisitsSection: React.FC<
  MedicalProfessionalVisitsSectionProps
> = ({ entries, disabled = false, onAdd }) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const typeLabel = useMemo(
    () =>
      ({
        MEDICAL_PROFESSIONAL: t(
          'newShift.medicalProfessionalVisits.types.medicalProfessional',
          { defaultValue: 'Medical Professional' }
        ),
        CONSULTANT: t('newShift.medicalProfessionalVisits.types.consultant', {
          defaultValue: 'Consultant'
        }),
        THERAPIST: t('newShift.medicalProfessionalVisits.types.therapist', {
          defaultValue: 'Therapist'
        }),
        OTHER: t('newShift.medicalProfessionalVisits.types.other', {
          defaultValue: 'Other'
        })
      }) as Record<MedicalProfessionalType, string>,
    [t]
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
          {t('newShift.medicalProfessionalVisits.title', {
            defaultValue: 'Medical Professional Visits'
          })}
        </h4>
        <Button
          type="button"
          variant="outline"
          title={t('common:buttons.add', { defaultValue: 'Add' })}
          onClick={() => setIsAddOpen(true)}
          isDisabled={disabled}
          className="rounded-10px font-medium!"
        />
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('newShift.medicalProfessionalVisits.empty', {
            defaultValue: 'No medical professional visits recorded yet.'
          })}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">
                  {t('newShift.medicalProfessionalVisits.columns.type', {
                    defaultValue: 'Type'
                  })}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t('newShift.medicalProfessionalVisits.columns.date', {
                    defaultValue: 'Date'
                  })}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t('newShift.medicalProfessionalVisits.columns.time', {
                    defaultValue: 'Time'
                  })}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t('newShift.medicalProfessionalVisits.columns.reason', {
                    defaultValue: 'Reason'
                  })}
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const displayType =
                  entry.professionalType === 'OTHER' &&
                  entry.otherProfessionalType?.trim()
                    ? entry.otherProfessionalType.trim()
                    : typeLabel[entry.professionalType];
                const visited = new Date(entry.visitedAt);
                return (
                  <tr
                    key={entry.id}
                    className="border-t border-border bg-card text-foreground"
                  >
                    <td className="px-3 py-2 align-top whitespace-nowrap">
                      {displayType}
                    </td>
                    <td className="px-3 py-2 align-top whitespace-nowrap">
                      {visited.toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2 align-top whitespace-nowrap">
                      {formatTime12Hour(entry.visitedAt)}
                    </td>
                    <td className="px-3 py-2 align-top break-words">
                      {entry.reason}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isAddOpen ? (
        <AddMedicalProfessionalVisitModal
          isOpen
          onClose={() => setIsAddOpen(false)}
          onAdd={onAdd}
          disabled={disabled}
        />
      ) : null}
    </div>
  );
};

export default MedicalProfessionalVisitsSection;
