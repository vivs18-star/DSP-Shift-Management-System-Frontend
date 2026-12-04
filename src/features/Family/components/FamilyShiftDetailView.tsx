import { useState } from 'react';

import {
  useFamilyPortalSettings,
  useFamilyShiftDetail
} from '@api/familyPortal';
import { SHIFT_STATUS } from '@constant/index';
import { CompletedShiftDocumentation } from '@features/Caregiver/HomeVisits/VisitDetails/CompletedShiftDocumentation';
import FamilyShiftNoteModal from '@features/Family/components/FamilyShiftNoteModal';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import SignatureField from '@lib/Common/SignatureCanvas';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  canFamilyReportOnShift,
  getFamilyShiftStatusBadge
} from './familyShiftStatusBadge';

type FamilyShiftDetailViewProps = {
  visitId: string;
  onReportNote: (visitId: string) => void;
};

const formatSummaryDuration = (seconds?: number | null) => {
  const safeSeconds = Math.max(0, Number(seconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
};

export default function FamilyShiftDetailView({
  visitId,
  onReportNote
}: FamilyShiftDetailViewProps) {
  const { t } = useTranslation(['users', 'layout']);
  const IMAGE_BASE_URL = import.meta.env.VITE_BASE_URL;
  const { data: shift, isLoading, isError } = useFamilyShiftDetail(visitId);
  const { data: portalSettings } = useFamilyPortalSettings();
  const [shiftNoteModal, setShiftNoteModal] = useState<'leave' | 'view' | null>(
    null
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 py-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse bg-muted rounded-xl h-24" />
        ))}
      </div>
    );
  }

  if (isError || !shift) {
    return (
      <div className="py-8 text-center text-sm text-Gray-400">
        {t('modals.completedShifts.couldNotLoadDetails')}
      </div>
    );
  }

  const shiftStatus = shift.status;
  const statusBadge = getFamilyShiftStatusBadge(shiftStatus, t);
  const isRunning = shiftStatus === SHIFT_STATUS.RUNNING;
  const showReportButton = canFamilyReportOnShift(shiftStatus);
  const showNotes = isRunning
    ? (portalSettings?.familyCurrentShiftNotesVisible ?? true)
    : (portalSettings?.familyPreviousShiftNotesVisible ?? true);
  const attestationChecked = Boolean(shift.attestation);
  const familyFreeformNotes = shift.familyFreeformNotes ?? [];
  const shiftLevelNote =
    familyFreeformNotes.find(
      (note) =>
        note.noteScope === 'SHIFT' ||
        (!note.noteScope && !note.shiftCarePlanItemId)
    ) ?? null;
  const hasShiftLevelNote = Boolean(shiftLevelNote?.content?.trim());

  const imageData: string[] =
    Array.isArray(shift.filePaths) && shift.filePaths.length
      ? shift.filePaths.map((filePath) => `${IMAGE_BASE_URL}${filePath}`)
      : [];

  return (
    <div className="flex flex-col gap-4">
      {isRunning ? (
        <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <div className="bg-sky-600 w-12 h-12 rounded-full flex items-center justify-center shrink-0">
            <Icon name="clock" className="text-white" />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <h5 className="text-15px sm:text-lg font-semibold leading-6 text-sky-800 dark:text-sky-300">
              {t('modals.completedShifts.shiftInProgressTitle')}
            </h5>
            <p className="text-13px sm:text-sm font-normal leading-5 text-sky-700 dark:text-sky-400">
              {t('layout:family.shiftInProgressDescription')}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-greenlightgradient border border-green-300 dark:border-green-700 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <div className="bg-greendarkgradient w-12 h-12 rounded-full flex items-center justify-center">
            <Icon name="submitted" className="text-white" />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <h5 className="text-15px sm:text-lg font-semibold leading-6 text-Green-800">
              {t('modals.completedShifts.shiftSubmittedTitle')}
            </h5>
            <p className="text-13px sm:text-sm font-normal leading-5 text-green-700 dark:text-green-400">
              {t('modals.completedShifts.shiftSubmittedDescription')}
            </p>
          </div>
        </div>
      )}

      {shift.documentationStatus === 'INCOMPLETE' && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
          <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
            {t('modals.completedShifts.documentationIncomplete')}
          </p>
        </div>
      )}

      {shiftStatus === SHIFT_STATUS.APPROVED && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
          <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
            {t('modals.completedShifts.approvedForBilling')}
          </p>
        </div>
      )}

      {shiftStatus === SHIFT_STATUS.REJECTED && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              {t('modals.completedShifts.wasRejected')}
            </p>
          </div>
          {shift.rejectionReason ? (
            <p className="text-sm text-red-700 dark:text-red-400 ml-4">
              {t('modals.completedShifts.rejectionReason', {
                reason: shift.rejectionReason
              })}
            </p>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">
          {t('modals.completedShifts.currentStatus')}{' '}
          <span
            className={`inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {showNotes && isRunning ? (
            <Button
              variant="outline"
              title={
                hasShiftLevelNote
                  ? t('layout:family.viewShiftNote')
                  : t('layout:family.leaveShiftNote')
              }
              onClick={() =>
                setShiftNoteModal(hasShiftLevelNote ? 'view' : 'leave')
              }
              className="rounded-lg! px-4! py-2.5!"
            />
          ) : null}
          {showNotes && !isRunning && hasShiftLevelNote ? (
            <Button
              variant="outline"
              title={t('layout:family.viewShiftNote')}
              onClick={() => setShiftNoteModal('view')}
              className="rounded-lg! px-4! py-2.5!"
            />
          ) : null}
          {showReportButton ? (
            <Button
              variant="filled"
              title={t('layout:family.reportIssue')}
              onClick={() => onReportNote(visitId)}
              className="rounded-lg! px-4! py-2.5!"
            />
          ) : null}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.shiftLocation')}
        </h5>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.patientIdName')}
            </p>
            <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
              {shift.clientName || '—'}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('layout:family.dsp')}
            </p>
            <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
              {shift.dspName || '—'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:col-span-2">
            <div className="rounded-xl bg-muted border border-border p-3">
              <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                {t('modals.completedShifts.lunch')}
              </p>
              <p className="text-15px sm:text-base font-medium text-foreground">
                {formatSummaryDuration(shift.lunchDurationSeconds)}
              </p>
            </div>
            <div className="rounded-xl bg-muted border border-border p-3">
              <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                {t('modals.completedShifts.break')}
              </p>
              <p className="text-15px sm:text-base font-medium text-foreground">
                {formatSummaryDuration(shift.breakDurationSeconds)}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 lg:col-span-2">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.addressAutofilled')}
            </p>
            <div className="flex items-start justify-between gap-2 flex-col sm:flex-row">
              {shift.address ? (
                <p className="text-15px sm:text-base font-medium leading-5 text-foreground flex-1">
                  {shift.address}
                </p>
              ) : (
                '-'
              )}
              <p className="text-xs font-normal leading-4 text-muted-foreground">
                {t('modals.completedShifts.accuracy', {
                  value: shift.gpsAccuracy
                    ? Number(shift.gpsAccuracy)?.toFixed(2)
                    : '0 '
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {showNotes && (
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
            {t('modals.completedShifts.notes')}
          </h5>
          <div className="bg-muted break-all border border-border rounded-xl p-3 sm:p-4 text-13px sm:text-sm text-muted-foreground">
            {shift.notes?.trim() || t('layout:family.noNotes')}
          </div>
          {shift.aiSummary?.trim() ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
                {t('layout:family.summary')}
              </p>
              <div className="bg-muted break-all border border-border rounded-xl p-3 sm:p-4 text-13px sm:text-sm text-muted-foreground">
                {shift.aiSummary}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {showNotes && (
        <CompletedShiftDocumentation
          visitId={visitId}
          clientId={shift.clientId}
          shiftStartedAt={shift.startedAt}
          viewerRole="family"
          familyFreeformNotes={familyFreeformNotes}
          isShiftRunning={isRunning}
        />
      )}

      <FamilyShiftNoteModal
        isOpen={shiftNoteModal !== null}
        onClose={() => setShiftNoteModal(null)}
        visitId={visitId}
        mode={shiftNoteModal === 'view' ? 'view' : 'leave'}
        note={shiftLevelNote}
        readOnly={!isRunning}
      />

      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.photoOptional')}
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {imageData.map((url: string, index: number) => (
            <Image
              className="relative aspect-square rounded-14px overflow-hidden border border-border bg-black"
              imageClassName="object-cover"
              key={`photo-${index}`}
              imgPath={url}
            />
          ))}
          {!imageData.length && (
            <p className="text-13px sm:text-sm font-normal leading-5 text-Gray-400">
              {t('modals.completedShifts.noPhotoCaptured')}
            </p>
          )}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.checklist')}
        </h5>
        <div className="flex flex-col gap-3">
          <CheckboxField
            id={`family-shift-${visitId}-clientPresent`}
            label={t('modals.completedShifts.checklist.clientPresent')}
            isChecked={Boolean(shift.clientPresent)}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm!',
              shift.clientPresent ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              shift.clientPresent ? '' : 'border-border!'
            )}
          />
          {shift.clientPresent && shift.clientPresentNote && (
            <p className="ml-7 rounded-lg bg-muted border border-border px-3 py-2 text-13px sm:text-sm text-muted-foreground break-all">
              {shift.clientPresentNote}
            </p>
          )}
          <CheckboxField
            id={`family-shift-${visitId}-medicationReviewed`}
            label={t('modals.completedShifts.checklist.medicationReviewed')}
            isChecked={Boolean(shift.medicationReviewed)}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm!',
              shift.medicationReviewed ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              shift.medicationReviewed ? '' : 'border-border!'
            )}
          />
          {shift.medicationReviewed && shift.medicationReviewedNote && (
            <p className="ml-7 rounded-lg bg-muted border border-border px-3 py-2 text-13px sm:text-sm text-muted-foreground break-all">
              {shift.medicationReviewedNote}
            </p>
          )}
          <CheckboxField
            id={`family-shift-${visitId}-safetyCheck`}
            label={t('modals.completedShifts.checklist.safetyCheckComplete')}
            isChecked={Boolean(shift.safetyCheck)}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm!',
              shift.safetyCheck ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              shift.safetyCheck ? '' : 'border-border!'
            )}
          />
          {shift.safetyCheck && shift.safetyCheckNote && (
            <p className="ml-7 rounded-lg bg-muted border border-border px-3 py-2 text-13px sm:text-sm text-muted-foreground break-all">
              {shift.safetyCheckNote}
            </p>
          )}
          <CheckboxField
            id={`family-shift-${visitId}-followUp`}
            label={t('modals.completedShifts.checklist.followUpRequired')}
            isChecked={Boolean(shift.followUp)}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm!',
              shift.followUp ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              shift.followUp ? '' : 'border-border!'
            )}
          />
          {shift.followUp && shift.followUpNote && (
            <p className="ml-7 rounded-lg bg-muted border border-border px-3 py-2 text-13px sm:text-sm text-muted-foreground break-all">
              {shift.followUpNote}
            </p>
          )}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.attestation')}
        </h5>
        <div className="bg-muted border border-border rounded-xl p-3 sm:p-4 inline-flex">
          <CheckboxField
            id={`family-shift-${visitId}-attest`}
            label={t('modals.completedShifts.attestationText')}
            isChecked={attestationChecked}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm! leading-5',
              attestationChecked ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              attestationChecked ? '' : 'border-border!'
            )}
            parentClassName="items-start"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('modals.completedShifts.yourNameToSign')}
          </p>
          <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
            {shift.attestationName || '-'}
          </p>
        </div>
        <div className="flex flex-col items-center gap-2">
          {typeof shift.signature === 'string' && shift.signature ? (
            <SignatureField value={shift.signature} previewOnly />
          ) : (
            <div className="bg-card border border-border rounded-14px w-full px-5 py-10 flex flex-col items-center gap-2">
              <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400 text-center">
                {t('modals.completedShifts.signatureBox')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
