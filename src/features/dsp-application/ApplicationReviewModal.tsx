import {
  useApplicationDetail,
  useArchiveApplication,
  useConvertApplication
} from '@api/dspApplication';
import { ROUTES } from '@constant/routesPath';
import { WEEKDAY_LABELS } from '@features/care-availability/CareAvailabilityFields';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import { useNavigate } from 'react-router-dom';

import type { CareWeekday } from '@features/care-availability/careAvailabilityTypes';

type Props = {
  isOpen: boolean;
  applicationId: string;
  onClose: () => void;
};

const boolLabel = (val: boolean) => (val ? 'Yes' : 'No');

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-1.5 border-b border-gray-100 last:border-0">
    <span className="text-xs font-medium text-gray-500 sm:w-48 shrink-0">
      {label}
    </span>
    <span className="text-sm text-gray-900">{value}</span>
  </div>
);

const openDspDetail = (
  navigate: ReturnType<typeof useNavigate>,
  dspId: string
) => {
  const toPath = ROUTES.ADMIN_DSP_DETAIL.navigatePath;
  if (toPath) navigate(toPath(dspId));
};

const ApplicationReviewModal = ({ isOpen, applicationId, onClose }: Props) => {
  const navigate = useNavigate();
  const { data, isLoading } = useApplicationDetail(applicationId);
  const archiveMutation = useArchiveApplication();
  const convertMutation = useConvertApplication();

  const handleArchive = async () => {
    await archiveMutation.mutateAsync(applicationId);
    onClose();
  };

  const handleConvert = async () => {
    try {
      const result = await convertMutation.mutateAsync(applicationId);
      onClose();
      openDspDetail(navigate, result.userId);
    } catch (err: unknown) {
      const errObj = err as {
        response?: { data?: { existingUserId?: string; message?: string } };
      };
      if (errObj?.response?.data?.existingUserId) {
        if (
          window.confirm(
            `${errObj.response.data.message ?? 'A user with this email already exists.'}  View the existing user?`
          )
        ) {
          onClose();
          openDspDetail(navigate, errObj.response.data.existingUserId);
        }
      }
    }
  };

  const groupedSelections = (data?.selections ?? []).reduce(
    (acc, s) => {
      const key = s.weekday ? `TIME_${s.weekday}` : s.category;
      if (!acc[key]) acc[key] = [];
      acc[key].push(s);
      return acc;
    },
    {} as Record<
      string,
      typeof data extends undefined
        ? never
        : NonNullable<typeof data>['selections']
    >
  );

  const renderSelections = (category: string) => {
    const items = groupedSelections[category];
    if (!items?.length) return <span className="text-gray-400">-</span>;
    return items.map((s) => (
      <span
        key={`${s.systemConfigId}${s.weekday ?? ''}`}
        className="inline-block text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded mr-1 mb-1"
      >
        {s.label}
        {s.explanation ? ` (${s.explanation})` : ''}
      </span>
    ));
  };

  const WEEKDAYS: CareWeekday[] = [
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY'
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Application Review"
      width="lg"
    >
      {isLoading || !data ? (
        <div className="relative min-h-[200px]">
          <SectionLoader />
        </div>
      ) : (
        <div className="flex flex-col gap-4 max-h-[70vh] overflow-y-auto px-1">
          {/* Header info */}
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-900">
              {data.firstName} {data.lastName}
            </h3>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                data.status === 'NEW'
                  ? 'bg-blue-100 text-blue-700'
                  : data.status === 'CONVERTED'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-500'
              }`}
            >
              {data.status}
            </span>
          </div>

          {data.emailAlreadyUser && (
            <div className="text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-lg px-3 py-2">
              A user with email {data.email} already exists in the system
              {data.existingUserId && (
                <button
                  type="button"
                  className="ml-1 underline"
                  onClick={() => {
                    onClose();
                    openDspDetail(navigate, data.existingUserId!);
                  }}
                >
                  View user
                </button>
              )}
            </div>
          )}

          {/* Personal info */}
          <div className="space-y-0">
            <Row label="Email" value={data.email} />
            <Row label="Phone" value={data.phone} />
            <Row
              label="Address"
              value={
                [data.addressLine1, data.city, data.state, data.zip]
                  .filter(Boolean)
                  .join(', ') || '-'
              }
            />
            <Row label="County" value={data.county ?? '-'} />
          </div>

          {/* Care fields */}
          <div className="space-y-0">
            <Row
              label="Employment Type"
              value={renderSelections('CARE_EMPLOYMENT_TYPE')}
            />
            <Row
              label="Emergency Shift Coverage"
              value={boolLabel(data.emergencyShiftCoverage)}
            />
            <Row
              label="Able to Transport"
              value={boolLabel(data.ableToTransport)}
            />
            <Row
              label="Has Own Vehicle"
              value={boolLabel(data.hasOwnVehicle)}
            />
            <Row label="Miles" value={renderSelections('CARE_MILES')} />
            <Row
              label="Emergency Distance"
              value={renderSelections('CARE_EMERGENCY_DISTANCE')}
            />
          </div>

          {/* Weekly availability */}
          <div className="space-y-0">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Weekly Availability
            </h4>
            {WEEKDAYS.map((day) => {
              const items = groupedSelections[`TIME_${day}`];
              return (
                <Row
                  key={day}
                  label={WEEKDAY_LABELS[day]}
                  value={
                    items?.length ? (
                      items.map((s) => (
                        <span
                          key={s.systemConfigId}
                          className="inline-block text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded mr-1 mb-1"
                        >
                          {s.label}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400">-</span>
                    )
                  }
                />
              );
            })}
          </div>

          {/* Skills */}
          <div className="space-y-0">
            <Row
              label="Not Willing To Work With"
              value={renderSelections('CARE_NOT_WILLING')}
            />
            {data.otherUnwillingTasks && (
              <Row
                label="Other Tasks Unwilling"
                value={data.otherUnwillingTasks}
              />
            )}
            <Row
              label="Nurse Skills"
              value={renderSelections('CARE_NURSE_SKILL')}
            />
            {data.otherNurseSkills && (
              <Row label="Other Nurse Skills" value={data.otherNurseSkills} />
            )}
            <Row
              label="Medication Management"
              value={boolLabel(data.medicationManagement)}
            />
            <Row
              label="Medical Equipment"
              value={boolLabel(data.medicalEquipment)}
            />
            <Row label="PBSP Support" value={boolLabel(data.pbspSupport)} />
            <Row
              label="OIS Certification"
              value={boolLabel(data.oisCertification)}
            />
            <Row label="OIS Level" value={renderSelections('CARE_OIS_LEVEL')} />
            <Row label="Languages" value={renderSelections('CARE_LANGUAGE')} />
            <Row
              label="Specializations"
              value={renderSelections('CARE_SPECIALIZATION')}
            />
          </div>

          {/* About me */}
          {data.aboutMe && <Row label="About Me" value={data.aboutMe} />}

          {/* Signature */}
          <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
            <p className="text-xs text-gray-500">Signed as</p>
            <p className="text-sm font-medium text-gray-900 italic">
              {data.signatureName}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {new Date(data.signedAt).toLocaleString()}
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
            {data.status === 'NEW' && (
              <>
                <button
                  type="button"
                  onClick={handleArchive}
                  disabled={archiveMutation.isPending}
                  className="px-4 py-2 text-sm font-medium border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {archiveMutation.isPending ? 'Archiving...' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={handleConvert}
                  disabled={convertMutation.isPending || data.emailAlreadyUser}
                  className="flex-1 px-4 py-2 text-sm font-medium bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {convertMutation.isPending ? 'Creating...' : 'Create DSP'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default ApplicationReviewModal;
