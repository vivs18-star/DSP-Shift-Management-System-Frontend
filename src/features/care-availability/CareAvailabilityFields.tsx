/**
 * Shared care-availability form body.
 * Extracted from CareAvailabilityModal so the same fields can be reused
 * in the public DSP application form.
 */
import { useMemo, useState } from 'react';

import { useGetSystemConfigLookup } from '@api/systemConfig';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Select from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';

import {
  CARE_WEEKDAYS,
  type CareAvailabilityBooleans,
  type CareAvailabilityFormState,
  type CareOption,
  type CareWeekday
} from './careAvailabilityTypes';

import type { FieldValues } from 'react-hook-form';

// ─── Constants ────────────────────────────────────────────────────
export const ABOUT_ME_MAX = 5000;
export const EXPLANATION_MAX = 2000;
export const EXPLANATION_LABELS = ['Depends', 'Other'];

export const WEEKDAY_LABELS: Record<CareWeekday, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday'
};

export const BOOLEAN_KEYS: (keyof CareAvailabilityBooleans)[] = [
  'acceptingNewClients',
  'emergencyShiftCoverage',
  'ableToTransport',
  'hasOwnVehicle',
  'medicationManagement',
  'medicalEquipment',
  'pbspSupport',
  'oisCertification'
];

// ─── Types ────────────────────────────────────────────────────────
export type FormValues = Omit<CareAvailabilityFormState, 'options'>;

export type PickOption = { value: string; label: string };

export type InitialState = {
  values: FormValues;
  known: CareOption[];
};

// ─── Empty defaults ───────────────────────────────────────────────
export const EMPTY_VALUES: FormValues = {
  acceptingNewClients: false,
  emergencyShiftCoverage: false,
  ableToTransport: false,
  hasOwnVehicle: false,
  medicationManagement: false,
  medicalEquipment: false,
  pbspSupport: false,
  oisCertification: false,
  aboutMe: '',
  selectedIds: {},
  availability: {},
  explanations: {}
};

// ─── Helpers ──────────────────────────────────────────────────────
export const useCategoryOptions = (category: string) => {
  const lookup = useGetSystemConfigLookup(category);
  return useMemo(() => {
    const options: CareOption[] = (lookup.data ?? []).map(
      ({ id, category: c, label }) => ({ id, category: c, label })
    );
    return { options, isLoading: lookup.isLoading };
  }, [lookup.data, lookup.isLoading]);
};

/**
 * Build a public-form compatible CareOption array from the API response
 * (used for the public DSP application page that fetches options directly).
 */
export const buildCareOptionsFromRaw = (
  options: Array<{ id: string; category: string; label: string }>
): CareOption[] =>
  options.map(({ id, category, label }) => ({ id, category, label }));

const toPick = (option: CareOption): PickOption => ({
  value: option.id,
  label: option.label
});

// ─── YesNoField ───────────────────────────────────────────────────
export const YesNoField = ({
  id,
  label,
  value,
  onChange
}: {
  id: string;
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) => (
  <div className="flex flex-col gap-2">
    <span className="fieldLabelRG">{label}</span>
    <div className="flex items-center gap-6">
      <CheckboxField<FieldValues>
        id={`${id}-yes`}
        label="Yes"
        isChecked={value}
        onChange={(event) => onChange(event.target.checked)}
      />
      <CheckboxField<FieldValues>
        id={`${id}-no`}
        label="No"
        isChecked={!value}
        onChange={(event) => onChange(!event.target.checked)}
      />
    </div>
  </div>
);

// ─── Props ────────────────────────────────────────────────────────
export type CareAvailabilityFieldsProps = {
  initial: InitialState;
  hideAcceptingNewClients?: boolean;
  acceptingNewClients?: boolean;
  /** When true, the fields use pre-fetched options instead of API hooks. */
  staticOptions?: CareOption[];
  /** Render extra sections between the last field and save/cancel */
  extraFields?: React.ReactNode;
  /** Override the bottom button bar (public form has its own) */
  renderActions?: (params: {
    handleSave: () => void;
    values: FormValues;
    allOptions: CareOption[];
  }) => React.ReactNode;
  /** Default button bar props */
  isSaving?: boolean;
  onCancel?: () => void;
  onSave: (form: CareAvailabilityFormState) => void | Promise<void>;
};

// ─── Main fields component ───────────────────────────────────────
const CareAvailabilityFields = ({
  initial,
  hideAcceptingNewClients = false,
  acceptingNewClients,
  staticOptions,
  extraFields,
  renderActions,
  isSaving = false,
  onCancel,
  onSave
}: CareAvailabilityFieldsProps) => {
  const [values, setValues] = useState<FormValues>(initial.values);

  // Dynamic (authenticated) or static (public form) options
  const employment = useCategoryOptions(
    SYSTEM_CONFIG_CATEGORY.CARE_EMPLOYMENT_TYPE
  );
  const miles = useCategoryOptions(SYSTEM_CONFIG_CATEGORY.CARE_MILES);
  const emergencyDistance = useCategoryOptions(
    SYSTEM_CONFIG_CATEGORY.CARE_EMERGENCY_DISTANCE
  );
  const timeRanges = useCategoryOptions(SYSTEM_CONFIG_CATEGORY.CARE_TIME_RANGE);
  const notWilling = useCategoryOptions(
    SYSTEM_CONFIG_CATEGORY.CARE_NOT_WILLING
  );
  const nurseSkills = useCategoryOptions(
    SYSTEM_CONFIG_CATEGORY.CARE_NURSE_SKILL
  );
  const oisLevels = useCategoryOptions(SYSTEM_CONFIG_CATEGORY.CARE_OIS_LEVEL);
  const languages = useCategoryOptions(SYSTEM_CONFIG_CATEGORY.CARE_LANGUAGE);
  const specializations = useCategoryOptions(
    SYSTEM_CONFIG_CATEGORY.CARE_SPECIALIZATION
  );

  const useStatic = Boolean(staticOptions);

  const pickStatic = (
    category: string
  ): { options: CareOption[]; isLoading: boolean } => ({
    options: (staticOptions ?? []).filter((o) => o.category === category),
    isLoading: false
  });

  const emp = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_EMPLOYMENT_TYPE)
    : employment;
  const mil = useStatic ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_MILES) : miles;
  const emDist = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_EMERGENCY_DISTANCE)
    : emergencyDistance;
  const tr = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_TIME_RANGE)
    : timeRanges;
  const nw = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_NOT_WILLING)
    : notWilling;
  const ns = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_NURSE_SKILL)
    : nurseSkills;
  const ois = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_OIS_LEVEL)
    : oisLevels;
  const lang = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_LANGUAGE)
    : languages;
  const spec = useStatic
    ? pickStatic(SYSTEM_CONFIG_CATEGORY.CARE_SPECIALIZATION)
    : specializations;

  const loaders = [emp, mil, emDist, tr, nw, ns, ois, lang, spec];
  const isLoadingOptions = loaders.some((l) => l.isLoading);

  const activeOptions = useMemo(
    () => loaders.flatMap((l) => l.options),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    loaders.map((l) => l.options)
  );

  const retiredOptions = useMemo(() => {
    if (isLoadingOptions) return [] as CareOption[];
    const initialIds = new Set<string>([
      ...Object.values(initial.values.selectedIds).flatMap((ids) => ids ?? []),
      ...Object.values(initial.values.availability).flatMap((ids) => ids ?? [])
    ]);
    const activeIds = new Set(activeOptions.map((o) => o.id));
    const seen = new Set<string>();
    return initial.known.filter((o) => {
      if (!initialIds.has(o.id) || activeIds.has(o.id)) return false;
      if (seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    });
  }, [isLoadingOptions, initial, activeOptions]);

  const allOptions = useMemo(
    () => [...activeOptions, ...retiredOptions],
    [activeOptions, retiredOptions]
  );
  const optionById = useMemo(
    () => new Map(allOptions.map((o) => [o.id, o])),
    [allOptions]
  );

  const patch = (next: Partial<FormValues>) =>
    setValues((prev) => ({ ...prev, ...next }));

  const setCategoryIds = (category: string, ids: string[]) =>
    setValues((prev) => ({
      ...prev,
      selectedIds: { ...prev.selectedIds, [category]: ids }
    }));

  const setWeekdayIds = (weekday: CareWeekday, ids: string[]) =>
    setValues((prev) => ({
      ...prev,
      availability: { ...prev.availability, [weekday]: ids }
    }));

  const pickedFor = (ids: string[] | undefined): PickOption[] =>
    (ids ?? [])
      .map((id) => optionById.get(id))
      .filter((o): o is CareOption => Boolean(o))
      .map(toPick);

  const renderExplanations = (category: string) => {
    const flagged = (values.selectedIds[category] ?? [])
      .map((id) => optionById.get(id))
      .filter(
        (o): o is CareOption =>
          Boolean(o) && EXPLANATION_LABELS.includes(o!.label.trim())
      );
    if (!flagged.length) return null;
    return (
      <div className="flex flex-col gap-3 mt-3">
        {flagged.map((option) => (
          <InputField
            key={option.id}
            type="text"
            label={`${option.label.trim()} - please explain`}
            placeholder="Enter details"
            maxLength={EXPLANATION_MAX}
            value={values.explanations[option.id] ?? ''}
            onChange={(event) =>
              patch({
                explanations: {
                  ...values.explanations,
                  [option.id]: event.target.value
                }
              })
            }
          />
        ))}
      </div>
    );
  };

  const renderSingle = (
    category: string,
    label: string,
    loader: { options: CareOption[] }
  ) => {
    const selected = pickedFor(values.selectedIds[category]);
    return (
      <div>
        <Select
          label={label}
          placeholder={`Select ${label}`}
          isClearable
          options={loader.options.map(toPick)}
          value={selected[0] ?? null}
          onChange={(val) => {
            const next = val as PickOption | null;
            setCategoryIds(category, next ? [next.value] : []);
          }}
        />
        {renderExplanations(category)}
      </div>
    );
  };

  const renderMulti = (
    category: string,
    label: string,
    loader: { options: CareOption[] }
  ) => (
    <div>
      <Select
        label={label}
        placeholder={`Select ${label}`}
        isMulti
        isClearable
        options={loader.options.map(toPick)}
        value={pickedFor(values.selectedIds[category])}
        onChange={(val) =>
          setCategoryIds(
            category,
            ((val ?? []) as PickOption[]).map((o) => o.value)
          )
        }
      />
      {renderExplanations(category)}
    </div>
  );

  const handleSave = () => {
    void onSave({
      ...values,
      acceptingNewClients: hideAcceptingNewClients
        ? Boolean(acceptingNewClients)
        : values.acceptingNewClients,
      options: allOptions
    });
  };

  if (isLoadingOptions) {
    return (
      <div className="relative min-h-40">
        <SectionLoader />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5">
        {hideAcceptingNewClients ? null : (
          <CheckboxField<FieldValues>
            id="care-accepting-new-clients"
            label="Accepting new Clients"
            isChecked={values.acceptingNewClients}
            onChange={(event) =>
              patch({ acceptingNewClients: event.target.checked })
            }
          />
        )}

        {renderSingle(
          SYSTEM_CONFIG_CATEGORY.CARE_EMPLOYMENT_TYPE,
          'Employment Type',
          emp
        )}

        <YesNoField
          id="care-emergency-coverage"
          label="Emergency Shift Coverage"
          value={values.emergencyShiftCoverage}
          onChange={(next) => patch({ emergencyShiftCoverage: next })}
        />
        <YesNoField
          id="care-able-to-transport"
          label="Able to Transport Clients"
          value={values.ableToTransport}
          onChange={(next) => patch({ ableToTransport: next })}
        />
        <YesNoField
          id="care-own-vehicle"
          label="Has Own Vehicle"
          value={values.hasOwnVehicle}
          onChange={(next) => patch({ hasOwnVehicle: next })}
        />

        {renderSingle(SYSTEM_CONFIG_CATEGORY.CARE_MILES, 'Miles', mil)}
        {renderSingle(
          SYSTEM_CONFIG_CATEGORY.CARE_EMERGENCY_DISTANCE,
          'Emergency Distance',
          emDist
        )}
      </div>

      <div className="flex flex-col gap-4 pt-4 border-t border-border">
        <h4 className="text-sm font-semibold text-foreground">
          Weekly Availability
        </h4>
        {CARE_WEEKDAYS.map((weekday) => (
          <Select
            key={weekday}
            label={WEEKDAY_LABELS[weekday]}
            placeholder="Select time ranges"
            isMulti
            isClearable
            options={tr.options.map(toPick)}
            value={pickedFor(values.availability[weekday])}
            onChange={(val) =>
              setWeekdayIds(
                weekday,
                ((val ?? []) as PickOption[]).map((o) => o.value)
              )
            }
          />
        ))}
      </div>

      <div className="flex flex-col gap-5 pt-4 border-t border-border">
        {renderMulti(
          SYSTEM_CONFIG_CATEGORY.CARE_NOT_WILLING,
          'Not Willing To Work With',
          nw
        )}
        {renderMulti(
          SYSTEM_CONFIG_CATEGORY.CARE_NURSE_SKILL,
          'Nurse Skills',
          ns
        )}

        <YesNoField
          id="care-medication-management"
          label="Medication Management"
          value={values.medicationManagement}
          onChange={(next) => patch({ medicationManagement: next })}
        />
        <YesNoField
          id="care-medical-equipment"
          label="Medical Equipment"
          value={values.medicalEquipment}
          onChange={(next) => patch({ medicalEquipment: next })}
        />
        <YesNoField
          id="care-pbsp-support"
          label="PBSP Support"
          value={values.pbspSupport}
          onChange={(next) => patch({ pbspSupport: next })}
        />
        <YesNoField
          id="care-ois-certification"
          label="OIS Certification"
          value={values.oisCertification}
          onChange={(next) => patch({ oisCertification: next })}
        />

        {values.oisCertification
          ? renderMulti(SYSTEM_CONFIG_CATEGORY.CARE_OIS_LEVEL, 'OIS Level', ois)
          : null}

        {renderMulti(SYSTEM_CONFIG_CATEGORY.CARE_LANGUAGE, 'Languages', lang)}
        {renderMulti(
          SYSTEM_CONFIG_CATEGORY.CARE_SPECIALIZATION,
          'Specializations',
          spec
        )}

        <TextArea
          name="careAboutMe"
          label="About Me"
          placeholder="Tell us about yourself"
          rows={4}
          value={values.aboutMe}
          onChange={(event) =>
            patch({ aboutMe: event.target.value.slice(0, ABOUT_ME_MAX) })
          }
        />
      </div>

      {extraFields}

      {renderActions ? (
        renderActions({ handleSave, values, allOptions })
      ) : (
        <div className="flex gap-3 pt-4 border-t border-border">
          <button
            type="button"
            className="flex-1 rounded-md font-medium text-sm text-foreground bg-card border border-border hover:bg-muted/50 py-2 px-4"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="flex-1 rounded-md font-medium text-sm bg-primary text-white hover:bg-primary/90 py-2 px-4"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
};

export default CareAvailabilityFields;
