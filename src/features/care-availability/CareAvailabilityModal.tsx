import { useState } from 'react';

import {
  useDspCareAvailability,
  useMyCareAvailability,
  useUpdateDspCareAvailability,
  useUpdateMyCareAvailability
} from '@api/user';
import Button from '@lib/Common/Button';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';

import { buildCareAvailabilityPayload } from './buildCareAvailabilityPayload';
import CareAvailabilityFields, {
  BOOLEAN_KEYS,
  EMPTY_VALUES,
  type FormValues,
  type InitialState
} from './CareAvailabilityFields';

import type {
  CareAvailabilityDTO,
  CareAvailabilityFormState,
  CareOption,
  UpdateCareAvailabilityDTO
} from './careAvailabilityTypes';

export type CareAvailabilityModalProps = {
  isOpen: boolean;
  onClose: () => void;
  mode: 'draft' | 'persist';
  dspId?: string;
  draft?: CareAvailabilityFormState | null;
  onDraftSave?: (next: CareAvailabilityFormState) => void;
  parentClassName?: string;
  /** Parent screen owns this flag, so the modal hides the checkbox and writes this value. */
  hideAcceptingNewClients?: boolean;
  acceptingNewClients?: boolean;
  /** Fired after a persist-mode save succeeds, with the flag that was written. */
  onPersisted?: (acceptingNewClients: boolean) => void;
};

// ─── Helpers ──────────────────────────────────────────────────────

const stateFromProfile = (profile: CareAvailabilityDTO): InitialState => {
  const values: FormValues = {
    ...EMPTY_VALUES,
    selectedIds: {},
    availability: {},
    explanations: {}
  };
  for (const key of BOOLEAN_KEYS) {
    (values as Record<string, unknown>)[key] = Boolean(profile[key]);
  }
  values.aboutMe = profile.aboutMe ?? '';

  const known: CareOption[] = [];
  for (const selection of profile.selections ?? []) {
    known.push({
      id: selection.systemConfigId,
      category: selection.category,
      label: selection.label
    });
    if (selection.weekday) {
      const list = values.availability[selection.weekday] ?? [];
      values.availability[selection.weekday] = [
        ...list,
        selection.systemConfigId
      ];
    } else {
      const list = values.selectedIds[selection.category] ?? [];
      values.selectedIds[selection.category] = [
        ...list,
        selection.systemConfigId
      ];
    }
    if (selection.explanation) {
      values.explanations[selection.systemConfigId] = selection.explanation;
    }
  }
  return { values, known };
};

const stateFromDraft = (
  draft: CareAvailabilityFormState | null | undefined
): InitialState => {
  if (!draft) return { values: EMPTY_VALUES, known: [] };
  const { options, ...values } = draft;
  return { values, known: options };
};

// ─── Profile snapshot hook ────────────────────────────────────────

type ProfileQuery = {
  data?: CareAvailabilityDTO;
  isFetching: boolean;
  isError: boolean;
};

const useProfileSnapshot = (query: ProfileQuery) => {
  const [snapshot, setSnapshot] = useState<InitialState | null>(null);
  if (!snapshot && !query.isFetching && query.data) {
    setSnapshot(stateFromProfile(query.data));
  }
  return snapshot;
};

// ─── Status gate ──────────────────────────────────────────────────

const PersistStatus = ({
  snapshot,
  isError,
  onClose,
  children
}: {
  snapshot: InitialState | null;
  isError: boolean;
  onClose: () => void;
  children: (initial: InitialState) => React.ReactNode;
}) => {
  if (snapshot) return <>{children(snapshot)}</>;
  if (isError) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Care availability could not be loaded.
        </p>
        <Button
          variant="outline"
          title="Close"
          onClick={onClose}
          className="w-full rounded-md font-medium text-sm text-foreground bg-card border-border hover:bg-muted/50!"
        />
      </div>
    );
  }
  return (
    <div className="relative min-h-40">
      <SectionLoader />
    </div>
  );
};

// ─── Persist gates ────────────────────────────────────────────────

type GateProps = {
  onClose: () => void;
  hideAcceptingNewClients?: boolean;
  acceptingNewClients?: boolean;
  onPersisted?: (acceptingNewClients: boolean) => void;
};

const SelfPersistGate = ({ onClose }: GateProps) => {
  const query = useMyCareAvailability() as unknown as ProfileQuery;
  const { mutateAsync, isPending } = useUpdateMyCareAvailability();
  const snapshot = useProfileSnapshot(query);

  const save = async (payload: UpdateCareAvailabilityDTO) => {
    try {
      await mutateAsync(payload);
      onClose();
    } catch {
      // Toast already handles the error
    }
  };

  return (
    <PersistStatus
      snapshot={snapshot}
      isError={query.isError}
      onClose={onClose}
    >
      {(initial) => (
        <CareAvailabilityFields
          initial={initial}
          isSaving={isPending}
          onCancel={onClose}
          onSave={(form) => save(buildCareAvailabilityPayload(form))}
        />
      )}
    </PersistStatus>
  );
};

const DspPersistGate = ({
  dspId,
  onClose,
  hideAcceptingNewClients,
  acceptingNewClients,
  onPersisted
}: GateProps & { dspId: string }) => {
  const query = useDspCareAvailability(dspId) as unknown as ProfileQuery;
  const { mutateAsync, isPending } = useUpdateDspCareAvailability(dspId);
  const snapshot = useProfileSnapshot(query);

  const save = async (payload: UpdateCareAvailabilityDTO) => {
    try {
      await mutateAsync(payload);
      onPersisted?.(payload.acceptingNewClients);
      onClose();
    } catch {
      // Toast already handles the error
    }
  };

  return (
    <PersistStatus
      snapshot={snapshot}
      isError={query.isError}
      onClose={onClose}
    >
      {(initial) => (
        <CareAvailabilityFields
          initial={initial}
          isSaving={isPending}
          onCancel={onClose}
          hideAcceptingNewClients={hideAcceptingNewClients}
          acceptingNewClients={acceptingNewClients}
          onSave={(form) => save(buildCareAvailabilityPayload(form))}
        />
      )}
    </PersistStatus>
  );
};

// ─── Modal ────────────────────────────────────────────────────────

const CareAvailabilityModal = ({
  isOpen,
  onClose,
  mode,
  dspId,
  draft,
  onDraftSave,
  parentClassName,
  hideAcceptingNewClients,
  acceptingNewClients,
  onPersisted
}: CareAvailabilityModalProps) => {
  const renderBody = () => {
    if (mode === 'draft') {
      return (
        <CareAvailabilityFields
          initial={stateFromDraft(draft)}
          isSaving={false}
          onCancel={onClose}
          hideAcceptingNewClients={hideAcceptingNewClients}
          acceptingNewClients={acceptingNewClients}
          onSave={(form) => {
            onDraftSave?.(form);
            onClose();
          }}
        />
      );
    }
    if (dspId) {
      return (
        <DspPersistGate
          dspId={dspId}
          onClose={onClose}
          hideAcceptingNewClients={hideAcceptingNewClients}
          acceptingNewClients={acceptingNewClients}
          onPersisted={onPersisted}
        />
      );
    }
    return <SelfPersistGate onClose={onClose} />;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Care Availability"
      width="lg"
      parentClassName={parentClassName}
    >
      {isOpen ? renderBody() : null}
    </Modal>
  );
};

export default CareAvailabilityModal;
