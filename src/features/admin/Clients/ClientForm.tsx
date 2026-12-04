import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent
} from 'react';

import { useGetCareCoordinatorList } from '@api/careCoordinator';
import { useGetClientFileTypes } from '@api/clientFileTypes';
import { CARE_COORDINATOR_KEYS } from '@api/common/careCoordinator.queryKey';
import {
  patientQueryKeyMap,
  PATIENT_KEYS_NAME
} from '@api/common/patient.queryKey';
import {
  downloadFile,
  useDeleteFile,
  usePatientFilesList,
  useUploadAdminFile
} from '@api/files';
import { useMutation } from '@api/index';
import {
  useMedicationSupportAccess,
  useSetMedicationSupportEnabled
} from '@api/medicationSupport';
import {
  fetchPatientProfileImageBlob,
  useCreatePatient,
  useGetClientById,
  useGetPatientChecklistItems,
  useReplacePatientChecklist,
  useUpdatePatientChecklistItem
} from '@api/patient';
import {
  useGetClientReminderAssignments,
  useUpdateClientReminderAssignments
} from '@api/reminder';
import { addressAutocompleteRepository } from '@api/repositories/addressAutocomplete';
import { filesRepository } from '@api/repositories/files';
import { patientRepository } from '@api/repositories/patient';
import { tagsRepository } from '@api/repositories/tags';
import { useGetRoles } from '@api/roles';
import { useGetSystemConfigByCategory } from '@api/systemConfig';
import { invalidateTagAssignments, useGetTagAssignments } from '@api/tags';
import { PaginatedData } from '@api/types';
import { CareCoordinatorDTO } from '@api/types/careCoordinator.dto';
import { sanitizeCarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import { ClientFileTypeDTO } from '@api/types/clientFileType.dto';
import { FileListRowDTO, FilesListPayload } from '@api/types/file.dto';
import {
  ClientReminderAssignmentDTO,
  ClientReminderAssignmentInput
} from '@api/types/reminder.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import {
  buildCategorySettingsMap,
  parseCarePlanCategorySettings,
  resolveCarePlanRequirementState
} from '@constant/carePlanCategorySettings';
import { SYSTEM_CONFIG_CATEGORY, USER_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { UserDetailField } from '@features/admin/AllUsers/components/userModalShared';
import {
  CarePlanFrequencyEditor,
  getCategoryCompletionDefaults,
  type CarePlanItemFormRow
} from '@features/admin/Clients/components/CarePlanFrequencyEditor';
import CarePlanSelectedItemsList from '@features/admin/Clients/components/CarePlanSelectedItemsList';
import { ChecklistChangeReasonModal } from '@features/admin/Clients/components/ChecklistChangeReasonModal';
import { GenerateClientChecklistModal } from '@features/admin/Clients/components/GenerateClientChecklistModal';
import { LinkChecklistItemsModal } from '@features/admin/Clients/components/LinkChecklistItemsModal';
import { ViewChecklistDocumentLinkModal } from '@features/admin/Clients/components/ViewChecklistDocumentLinkModal';
import { MedicationSupportAccessPanel } from '@features/admin/Clients/MedicationSupportAccessPanel';
import {
  buildClientChecklistChanges,
  getChecklistChangeReasonRequiredChanges,
  stableStringify,
  withChecklistAiHints,
  type ChecklistAiOriginal,
  type ChecklistItemChange
} from '@features/admin/Clients/utils/clientChecklistChangeUtils';
import {
  mapSelectedClientChecklistSuggestions,
  type ClientChecklistSuggestionDraft
} from '@features/admin/Clients/utils/clientChecklistSuggestionUtils';
import {
  buildClientChecklistLabels,
  clientChecklistRowsKey,
  ensureCarePlanItemId,
  findInvalidChecklistTiming,
  isStoredChecklistItem,
  parseCarePlanLabelText,
  parseClientChecklistRows,
  withChecklistItemDocumentLink
} from '@features/admin/Clients/utils/clientChecklistItems';
import {
  useCarePlanTemplateListForClient,
  useFormTemplateDetail
} from '@features/admin/FormBuilder/api/hooks';
import {
  useClientCarePlanSubmissions,
  useCreateFormSubmission,
  useDeleteFormSubmission
} from '@features/admin/FormBuilder/api/submission-hooks';
import CarePlanHistoryModal from '@features/admin/FormBuilder/components/CarePlanHistoryModal';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import {
  getCarePlanTemplateId,
  isCarePlanSubmissionOutdated,
  pickNewestCarePlanDocument,
  resolveActiveCarePlanKind,
  splitActiveAndHistoryCarePlans
} from '@features/admin/FormBuilder/utils/carePlanSubmissionUtils';
import {
  CLIENT_OTHER_CHECKLIST_CATEGORY,
  CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR
} from '@features/Caregiver/NewShift/utils/carePlanLabelUtils';
import {
  CARE_PLAN_INTERVAL_DAYS_MAX,
  CARE_PLAN_INTERVAL_DAYS_MIN
} from '@helper/carePlanTiming';
import { CLIENT_CHECKLIST_JOB_QUERY_PARAM } from '@helper/clientChecklistJobDeepLink';
import {
  addCalendarYearsToDateISO,
  formatDateTime12Hour,
  getCurrentDateISO,
  getStartOfToday
} from '@helper/dateUtils';
import { resolveRoleIdsBySlugs } from '@helper/resolveRoleId';
import { yupResolver } from '@hookform/resolvers/yup';
import { useDebounce } from '@hooks/useDebounce';
import usePermission from '@hooks/usePermission';
import { useReportFormDirty } from '@hooks/useReportFormDirty';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import ProfileImageUploadCard from '@lib/Common/ProfileImageUpload';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import {
  FILE_MAGIC_PROFILE,
  validateFilesMagicBytes
} from '@lib/fileValidation';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import {
  createClientSchema,
  CreateClientSchemaType
} from '@schema/clientSchema';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import moment from 'moment';
import {
  Controller,
  Resolver,
  SubmitHandler,
  useFieldArray,
  useForm
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import {
  findStateOptionByName,
  resolveStateDisplayName,
  useLocationCountries,
  useLocationStates
} from '@/api/locations';
import { LocationCitySelectField } from '@/components/LocationCitySelectField';
import { StateCountyFields } from '@/components/StateCountyFields';
import TagMultiSelect from '@/components/TagMultiSelect';
import {
  combineName,
  formatFileSize,
  showToast,
  formatPhoneInput
} from '@/helper';
import {
  buildStreetAndZipQuery,
  fetchCityStateFromZipCode,
  lookupAddressDetailsByQuery,
  streetGeocodeMatchesUserInput
} from '@/helper/addressLookup';
import { runSubmitAddressZipValidation } from '@/helper/addressZipValidation';
import { applyAddressDetailsToForm } from '@/helper/applyAddressDetailsToForm';
import { handleEntityPhoneSubmitError } from '@/helper/entityPhoneValidation';

import CarePlanChecklistModal from './CarePlanChecklistModal';
import CarePlanItemPickerModal, {
  type CarePlanPickerSelection
} from './CarePlanItemPickerModal';
import ClientAuditExportModal from './ClientAuditExportModal';
import ClientAvailableHoursSection from './ClientAvailableHoursSection';
import ClientContactNotesHistoryModal from './ClientContactNotesHistoryModal';
import {
  CLIENT_FORM_DOCUMENTS_SUB_TABS,
  CLIENT_FORM_PORTAL_ROOT_ID,
  CLIENT_FORM_PRIMARY_TABS,
  type ClientFormDocumentsSubTabId,
  type ClientFormPrimaryTabId
} from './clientFormTabs.constants';
import ClientHoursHistoryModal from './ClientHoursHistoryModal';
import ClientRemindersSection from './ClientRemindersSection';
import ClientCareChangeHistory from './components/ClientCareChangeHistory';
import ClientEmergencyPlansSection from './components/ClientEmergencyPlansSection';
import ClientFormCareSettingTile from './components/ClientFormCareSettingTile';
import ClientFormDocumentsDropHint from './components/ClientFormDocumentsDropHint';
import ClientFormFullscreenShell from './components/ClientFormFullscreenShell';
import ClientFormSectionHeading from './components/ClientFormSectionHeading';
import ClientPrefillFieldHighlight from './components/ClientPrefillFieldHighlight';
import CreateResponsiblePartyModal from './components/CreateResponsiblePartyModal';
import PoolAllocationsSection from './components/PoolAllocationsSection';
import SafeZonesSection from './SafeZonesSection';
import { catalogParentIdsWithChildren } from './utils/carePlanAssignable';
import { resolveClientCanEdit } from './utils/clientCanEdit';
import {
  buildClientFormPrefill,
  clearPendingClientDocumentPrefill,
  getClientPrefillFieldStatus,
  getFlaggedClientPrefillFields,
  matchPrefillOption,
  peekPendingClientDocumentPrefill,
  type PendingClientDocumentPrefill
} from './utils/clientDocumentPrefill';
import {
  isAvailableHoursConflictError,
  parseConflictCurrentHours,
  readClientAvailableHours,
  withExpectedAvailableHours
} from './utils/clientProfileHoursSave';

import type { ClientSafeZone } from './safeZones.constants';
import type { RoleDto } from '@api/repositories/roles';
import type { ClientPrefillFieldKey } from '@api/types/clientDocumentPrefill.dto';
import type {
  PatientWritePayload,
  ReplacePatientChecklistPayload
} from '@api/types/patient.admin.dto';
import type { SystemConfigItem } from '@api/types/systemConfig.dto';
import type { AddressSuggestion } from '@api/utils/addressSuggestion';
import type {
  FormSubmissionData,
  FormSubmissionDTO,
  FormTemplateDTO
} from '@features/admin/FormBuilder/api/types';
import type { TFunction } from 'i18next';

const parseClientFormDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const parsed = moment(value, 'YYYY-MM-DD', true);
  return parsed.isValid() ? parsed.toDate() : null;
};

const formatClientFormDate = (date: Date | string): string =>
  moment(date).format('YYYY-MM-DD');

const minClientDocumentExpirationDate = (effectiveIso: string): Date => {
  const today = getStartOfToday();
  const effective = parseClientFormDate(effectiveIso);
  if (!effective) return today;
  effective.setHours(0, 0, 0, 0);
  return effective > today ? effective : today;
};

function formatClientStreetLine(values: {
  address: string;
  buildingNumber?: string | null;
  apartmentNumber?: string | null;
}): string {
  const parts: string[] = [];
  const street = values.address.trim();
  if (street) parts.push(street);
  const building = values.buildingNumber?.trim();
  const apartment = values.apartmentNumber?.trim();
  if (building) parts.push(`Bldg ${building}`);
  if (apartment) parts.push(`Apt ${apartment}`);
  return parts.join(', ');
}

const CLIENT_FILE_CATEGORY_KEYS: Record<string, string> = {
  ISP: 'ISP',
  'Risk Plan': 'RiskPlan',
  'Care Plan': 'CarePlan',
  Other: 'Other'
};

function translateClientFileCategory(
  name: string | undefined | null,
  t: TFunction<['clients', 'common']>
): string {
  if (!name) return t('form.uncategorized');
  const key = CLIENT_FILE_CATEGORY_KEYS[name];
  return key ? t(`form.fileCategories.${key}`, { defaultValue: name }) : name;
}

interface ClientFormProps {
  onClose: () => void;
  isOpen: boolean;
  clientId: string | null;
  readOnly?: boolean;
}

type StagedClientFile = {
  file: File;
  clientFileTypeId: string;
  categoryName: string;
  uploadDate: string;
  effectiveDate: string;
  expirationDate: string;
};

const COUNTRY_VALUE_US = 'US';
const INLINE_CARE_PLAN_FORM_ID = 'inline-care-plan-upload-form';
const CLIENT_FORM_VIEW_ALLOW = 'client-form-view-allow';
/** Prefill fields highlighted even when simply not found (the rest only on low confidence). */
const PREFILL_ALWAYS_FLAG_KEYS = new Set<ClientPrefillFieldKey>([
  'firstName',
  'lastName',
  'phone',
  'address',
  'primaryContactName',
  'primaryContactPhone'
]);

/** Rows edited on the Checklist tab; saved apart from the client form. */
type ClientChecklistFormValues = Pick<
  CreateClientSchemaType,
  'carePlanItems' | 'otherChecklistItems'
>;

const carePlanLabelKey = (label: unknown): string =>
  parseCarePlanLabelText(label).toLowerCase();

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as
    | { message?: string | string[] }
    | undefined;
  if (Array.isArray(data?.message) && data.message[0]) {
    return String(data.message[0]);
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }
  return fallback;
};

function asRoleDtoList(raw: unknown): RoleDto[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (role): role is RoleDto =>
        role != null &&
        typeof role === 'object' &&
        typeof (role as RoleDto).id === 'string' &&
        typeof (role as RoleDto).slug === 'string'
    );
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    Array.isArray((raw as { data: unknown }).data)
  ) {
    return asRoleDtoList((raw as { data: unknown }).data);
  }
  return [];
}

function asClientFileTypeList(raw: unknown): ClientFileTypeDTO[] {
  if (Array.isArray(raw)) return raw;
  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    Array.isArray((raw as { data: ClientFileTypeDTO[] }).data)
  ) {
    return (raw as { data: ClientFileTypeDTO[] }).data;
  }
  return [];
}

function asClientReminderAssignmentList(
  raw: unknown
): ClientReminderAssignmentDTO[] {
  if (Array.isArray(raw)) return raw;
  if (
    raw &&
    typeof raw === 'object' &&
    'data' in raw &&
    Array.isArray((raw as { data: ClientReminderAssignmentDTO[] }).data)
  ) {
    return (raw as { data: ClientReminderAssignmentDTO[] }).data;
  }
  return [];
}

type ClientFileCategoryStatus = {
  id: string;
  name: string;
  isRequired: boolean;
  isSatisfied: boolean;
};

const parseFullAddress = (address: string) => {
  const parts = address.split(',').map((p) => p.trim());
  let streetAddress = address;
  let city = '';
  let state = '';
  let pincode = '';
  let country = 'US';

  if (parts.length >= 4) {
    country = parts[parts.length - 1];
    const stateZip = parts[parts.length - 2].split(' ').filter(Boolean);
    if (stateZip.length >= 2) {
      pincode = stateZip[stateZip.length - 1];
      state = stateZip.slice(0, -1).join(' ');
    } else {
      state = parts[parts.length - 2];
    }
    city = parts[parts.length - 3];
    streetAddress = parts.slice(0, -3).join(', ');
  } else if (parts.length === 3) {
    const stateZip = parts[2].split(' ').filter(Boolean);
    if (stateZip.length >= 2) {
      pincode = stateZip[stateZip.length - 1];
      state = stateZip.slice(0, -1).join(' ');
    } else {
      state = parts[2];
    }
    city = parts[1];
    streetAddress = parts[0];
  }
  return { streetAddress, city, state, pincode, country };
};

const parseSafeZones = (raw: unknown): ClientSafeZone[] => {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const zone = item as Record<string, unknown>;
    const label = String(zone.label ?? '').trim();
    const address = String(zone.address ?? '').trim();
    const latitude = Number(zone.latitude);
    const longitude = Number(zone.longitude);
    if (
      !label ||
      !address ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return [];
    }
    return [
      {
        id:
          typeof zone.id === 'string' && zone.id.trim()
            ? zone.id
            : crypto.randomUUID(),
        label,
        address,
        latitude,
        longitude
      }
    ];
  });
};

const defaultForm: CreateClientSchemaType = {
  firstName: '',
  lastName: '',
  phone: '',
  primaryContactName: '',
  primaryContactPhone: '',
  address: '',
  buildingNumber: '',
  apartmentNumber: '',
  city: '',
  state: '',
  county: '',
  _locationCountyRequired: false,
  school: '',
  pincode: '',
  country: 'US',
  notes: '',
  availableHours: 0,
  availableMiles: null,
  monthlyMilesAllocation: null,
  dateOfService: null,
  monthlyHoursAllocation: null,
  status: 'PROSPECT',
  careCoordinatorId: '',
  evvException: false,
  allowTwoToOneCare: false,
  allowThreeToOneCare: false,
  mileageAllowed: false,
  medicationSupportRequired: false,
  dspIds: [],
  dspsLivingWithClient: false,
  livingWithDspIds: [],
  hasResponsibleParty: false,
  responsiblePartyIds: [],
  accessToSensitiveInformation: false,
  carePlanItems: [],
  otherChecklistItems: [],
  safeZones: []
};

function getCreatedIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const r = res as { data?: unknown };
  const payload =
    r.data && typeof r.data === 'object'
      ? (r.data as Record<string, unknown>)
      : (res as Record<string, unknown>);
  if (typeof payload.id === 'string' && payload.id.length > 0) {
    return payload.id;
  }
  const inner = payload.data;
  if (typeof inner === 'string' && inner.length > 0) return inner;
  if (inner && typeof inner === 'object' && inner !== null) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return undefined;
}

function getUploadedFileIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const payload =
    'data' in (res as Record<string, unknown>)
      ? ((res as { data?: unknown }).data as unknown)
      : res;

  if (!payload || typeof payload !== 'object') return undefined;

  const directFileIds = (payload as { fileIds?: unknown }).fileIds;
  if (
    Array.isArray(directFileIds) &&
    typeof directFileIds[0] === 'string' &&
    directFileIds[0].length > 0
  ) {
    return directFileIds[0];
  }

  const nested = (payload as { data?: unknown }).data;
  if (!nested || typeof nested !== 'object') return undefined;

  const nestedFileIds = (nested as { fileIds?: unknown }).fileIds;
  if (
    Array.isArray(nestedFileIds) &&
    typeof nestedFileIds[0] === 'string' &&
    nestedFileIds[0].length > 0
  ) {
    return nestedFileIds[0];
  }

  return undefined;
}

const ClientForm = ({
  onClose,
  isOpen,
  clientId,
  readOnly = false
}: ClientFormProps) => {
  const { t } = useTranslation(['clients', 'common']);
  const navigate = useNavigate();
  const isEditMode = Boolean(clientId);
  const isViewMode = Boolean(readOnly && clientId);
  const careSettingViewProps = isViewMode
    ? {
        readOnly: true as const,
        enabledLabel: t('detail.careSettingEnabled'),
        disabledLabel: t('detail.careSettingDisabled')
      }
    : {};
  const authUser = useAppSelector(currentUser);
  const roleSlug = authUser?.role?.slug as string | undefined;
  const canAuditExport =
    isEditMode &&
    (roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN);

  const clientStatusOptions = useMemo(
    () => [
      { label: t('status.prospect'), value: 'PROSPECT' },
      { label: t('status.active'), value: 'ACTIVE' },
      { label: t('status.inactive'), value: 'INACTIVE' }
    ],
    [t]
  );

  const countryOptions = useMemo(
    () => [{ label: t('country.unitedStates'), value: COUNTRY_VALUE_US }],
    [t]
  );
  // const perm = usePermission('CLIENTS');
  const hoursPerm = usePermission('CLIENT_HOURS');
  const clientsPerm = usePermission('CLIENTS');
  const canSetHoursFields = hoursPerm.canEdit;
  const canViewHoursHistory = hoursPerm.canView;
  const canViewContactNotes = clientsPerm.canView;
  const canEditClient = clientsPerm.canEdit;
  const canAddHours = hoursPerm.canCreate;
  const canRemoveHours = hoursPerm.canDelete;

  const modalFileInputRef = useRef<HTMLInputElement>(null);
  const stagedFilesListRef = useRef<HTMLDivElement>(null);
  const [isAuditExportOpen, setIsAuditExportOpen] = useState(false);
  const [isCarePlanItemPickerOpen, setIsCarePlanItemPickerOpen] =
    useState(false);
  const [stagedFiles, setStagedFiles] = useState<StagedClientFile[]>([]);
  const [customOptions, setCustomOptions] = useState<string[]>([]);
  const [customOptionPendingDelete, setCustomOptionPendingDelete] = useState<
    string | null
  >(null);
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([]);
  const [isCategoryDropzoneDragging, setIsCategoryDropzoneDragging] =
    useState(false);
  const [selectedCarePlanTemplateId, setSelectedCarePlanTemplateId] =
    useState('');
  /** Care Supports category: fill a form template or upload a document. */
  const [carePlanInputMode, setCarePlanInputMode] = useState<
    'form' | 'document'
  >('form');
  const [isCarePlanReplaceConfirmOpen, setIsCarePlanReplaceConfirmOpen] =
    useState(false);
  const [replaceActiveCarePlanOnSave, setReplaceActiveCarePlanOnSave] =
    useState(false);
  const [pendingCarePlanPdfPreviewUrl, setPendingCarePlanPdfPreviewUrl] =
    useState<string | null>(null);
  const [uploadEffectiveDate, setUploadEffectiveDate] = useState<string>(() =>
    getCurrentDateISO()
  );
  const [uploadExpirationDate, setUploadExpirationDate] = useState<string>(() =>
    addCalendarYearsToDateISO(getCurrentDateISO(), 1)
  );
  const [requiredWarningState, setRequiredWarningState] = useState<{
    missingCategories: string[];
    pendingValues: CreateClientSchemaType;
  } | null>(null);
  /** Set after first successful create in this session (update + retry upload without duplicate patient). */
  const [createdClientId, setCreatedClientId] = useState<string | null>(null);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [persistedProfileImageUrl, setPersistedProfileImageUrl] = useState<
    string | null
  >(null);
  const [profileImageAction, setProfileImageAction] = useState<
    'unchanged' | 'remove' | 'replace'
  >('unchanged');
  const [isProfileImageLoading, setIsProfileImageLoading] = useState(false);
  const [hoursLogOpen, setHoursLogOpen] = useState(false);
  const [contactNotesOpen, setContactNotesOpen] = useState(false);
  const [isCreateResponsiblePartyOpen, setIsCreateResponsiblePartyOpen] =
    useState(false);
  const [createdResponsiblePartyOptions, setCreatedResponsiblePartyOptions] =
    useState<{ value: string; label: string }[]>([]);
  const effectiveClientId = clientId ?? createdClientId;
  const excludeClientIdRef = useRef<string | undefined>(undefined);
  excludeClientIdRef.current = effectiveClientId ?? undefined;
  const clientSchema = useMemo(
    () => createClientSchema(() => excludeClientIdRef.current),
    []
  );
  const [isCarePlanPickerOpen, setIsCarePlanPickerOpen] = useState(false);
  const [isCarePlanFormOpen, setIsCarePlanFormOpen] = useState(false);
  const [isCarePlanViewOpen, setIsCarePlanViewOpen] = useState(false);
  const [isCarePlanVersionHistoryOpen, setIsCarePlanVersionHistoryOpen] =
    useState(false);
  const [carePlanVersionHistoryTitle, setCarePlanVersionHistoryTitle] =
    useState('');
  const [
    carePlanVersionHistorySubmissions,
    setCarePlanVersionHistorySubmissions
  ] = useState<FormSubmissionDTO[]>([]);
  const [selectedCarePlanTemplate, setSelectedCarePlanTemplate] =
    useState<FormTemplateDTO | null>(null);
  const [selectedCarePlanSubmission, setSelectedCarePlanSubmission] =
    useState<FormSubmissionDTO | null>(null);
  const [activeCarePlanPdfPreview, setActiveCarePlanPdfPreview] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isLinkChecklistOpen, setIsLinkChecklistOpen] = useState(false);
  const [viewLinkedChecklistItem, setViewLinkedChecklistItem] = useState<{
    itemLabel: string;
    documentLink: NonNullable<CarePlanItemFormRow['documentLink']>;
  } | null>(null);
  const [isGenerateChecklistOpen, setIsGenerateChecklistOpen] = useState(false);
  /** Checklist as last stored on the API; baseline for the "why" popup. */
  const persistedChecklistRef = useRef<unknown[]>([]);
  /**
   * RG allocated balance as loaded from the API; sent back as
   * `expectedAvailableHours` when the admin changes the balance (MED-BUG-10).
   */
  const loadedAvailableHoursRef = useRef<number | null>(null);
  /** AI suggestions as generated, keyed by checklist item id (until saved). */
  const aiChecklistOriginalsRef = useRef<Map<string, ChecklistAiOriginal>>(
    new Map()
  );
  const [checklistReasonPrompt, setChecklistReasonPrompt] = useState<{
    changes: ChecklistItemChange[];
    resolve: (reason: string | null) => void;
  } | null>(null);
  const [checklistDeepLinkJobId, setChecklistDeepLinkJobId] = useState<
    string | null
  >(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const checklistJobParam = searchParams.get(CLIENT_CHECKLIST_JOB_QUERY_PARAM);
  const { data: patientAssignmentRows = [] } = useGetTagAssignments(
    'patient',
    clientId,
    isOpen && Boolean(clientId)
  );
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);
  const [reminderAssignments, setReminderAssignments] = useState<
    ClientReminderAssignmentInput[]
  >([]);

  const patientTagLabels = useMemo(
    () =>
      patientAssignmentRows
        .map((row) => row.label?.trim())
        .filter((label): label is string => Boolean(label)),
    [patientAssignmentRows]
  );

  useEffect(() => {
    if (!clientId) return;
    if (!Array.isArray(patientAssignmentRows)) return;
    const next = patientAssignmentRows.map((r) => r.tagId);
    setTagIds(next);
    setOriginalTagIds(next);
  }, [clientId, patientAssignmentRows]);

  useEffect(() => {
    if (!isOpen) {
      setTagIds([]);
      setOriginalTagIds([]);
      setCustomOptions([]);
      setCustomOptionPendingDelete(null);
      setProfileImageFile(null);
      setPersistedProfileImageUrl(null);
      setProfileImageAction('unchanged');
      setIsProfileImageLoading(false);
    }
  }, [isOpen]);

  const { data: rolesData } = useGetRoles();
  const rolesList = useMemo(
    () => asRoleDtoList(rolesData?.data),
    [rolesData?.data]
  );
  const clientTagRoleIds = useMemo(
    () => resolveRoleIdsBySlugs([USER_ROLE.CLIENT], rolesList),
    [rolesList]
  );

  const [filePendingDelete, setFilePendingDelete] =
    useState<FileListRowDTO | null>(null);
  const [editingCarePlanIndex, setEditingCarePlanIndex] = useState<
    number | null
  >(null);
  const [editCarePlanLabel, setEditCarePlanLabel] = useState('');
  const [editingOtherChecklistIndex, setEditingOtherChecklistIndex] = useState<
    number | null
  >(null);
  const [editOtherChecklistLabel, setEditOtherChecklistLabel] = useState('');
  const [otherChecklistDraft, setOtherChecklistDraft] = useState('');
  const [isZipChecking, setIsZipChecking] = useState(false);
  const zipValidationInFlightRef = useRef(false);
  const resolveClientStateNameRef = useRef<
    (input: string | undefined) => string
  >((input) => input?.trim() ?? '');
  const { data: clientFileTypesRaw } = useGetClientFileTypes(false, isOpen);
  const allClientFileTypes = useMemo(
    () => asClientFileTypeList(clientFileTypesRaw),
    [clientFileTypesRaw]
  );

  const queryClient = useQueryClient();
  const { mutateAsync: createClient, isPending: isCreatePending } =
    useCreatePatient();
  const { mutateAsync: updatePatientMutation, isPending: isUpdatePending } =
    useMutation({
      showToast: false,
      mutationFn: async ({
        id,
        data
      }: {
        id: string;
        data: PatientWritePayload | Record<string, unknown>;
      }) => patientRepository.updatePatient(id, data),
      onSuccess: (_data, variables) => {
        queryClient.invalidateQueries({
          queryKey: patientQueryKeyMap.patientList()
        });
        queryClient.invalidateQueries({
          queryKey: patientQueryKeyMap.getClientById(variables.id)
        });
        queryClient.invalidateQueries({
          queryKey: [CARE_COORDINATOR_KEYS.LIST]
        });
      }
    });
  const { data: clientData, isLoading: isClientLoading } = useGetClientById(
    clientId!,
    isOpen && isEditMode
  );
  const { data: checklistState, isLoading: isChecklistLoading } =
    useGetPatientChecklistItems(clientId, isOpen && isEditMode);
  const { mutateAsync: replaceChecklist, isPending: isChecklistSaving } =
    useReplacePatientChecklist();
  const { mutateAsync: updateChecklistItem } = useUpdatePatientChecklistItem();
  /** Comparable key of the checklist as last loaded/saved (dirty check). */
  const [checklistBaselineKey, setChecklistBaselineKey] = useState(() =>
    clientChecklistRowsKey([], [], [])
  );
  const lastClientRelationsCallAt = useMemo(() => {
    if (!clientData) return null;
    const raw = ((clientData as { data?: Record<string, unknown> })?.data ??
      clientData) as Record<string, unknown>;
    return typeof raw.lastCallAt === 'string' ? raw.lastCallAt : null;
  }, [clientData]);
  /** View Client Edit button: driven by `canEdit` on GET /patient/:id. */
  const showViewEditButton = useMemo(
    () => resolveClientCanEdit(clientData),
    [clientData]
  );

  const { data: filesPage, isFetching: isFilesFetching } = usePatientFilesList(
    effectiveClientId,
    isOpen && Boolean(effectiveClientId)
  );

  const uploadedFiles = useMemo<FileListRowDTO[]>(
    () => (filesPage as FilesListPayload | undefined)?.data ?? [],
    [filesPage]
  );
  const activeClientFileTypes = useMemo(
    () =>
      allClientFileTypes.filter(
        (row) => row.isActive && row.effectiveDate <= getCurrentDateISO()
      ),
    [allClientFileTypes]
  );
  const fileCategoryNameById = useMemo(
    () =>
      new Map(
        allClientFileTypes.map((type) => [
          type.id,
          translateClientFileCategory(type.name, t)
        ])
      ),
    [allClientFileTypes, t]
  );
  const originalFileCategoryById = useMemo(
    () => new Map(allClientFileTypes.map((type) => [type.id, type.name])),
    [allClientFileTypes]
  );
  const { data: carePlanSubmissionsResponse } = useClientCarePlanSubmissions(
    effectiveClientId ?? '',
    Boolean(effectiveClientId)
  );
  const carePlanSubmissions = useMemo(
    () =>
      Array.isArray(carePlanSubmissionsResponse)
        ? carePlanSubmissionsResponse
        : ((
            carePlanSubmissionsResponse as
              | { data?: FormSubmissionDTO[] }
              | undefined
          )?.data ?? []),
    [carePlanSubmissionsResponse]
  );
  const { activeCarePlan, versionHistory, carePlanHistory } = useMemo(
    () => splitActiveAndHistoryCarePlans(carePlanSubmissions),
    [carePlanSubmissions]
  );
  const uploadedCarePlanDocuments = useMemo(
    () =>
      uploadedFiles.filter((file) => {
        const typeName =
          allClientFileTypes.find((row) => row.id === file.clientFileTypeId)
            ?.name ??
          file.documentType ??
          '';
        return typeName.trim().toLowerCase() === 'care plan';
      }),
    [uploadedFiles, allClientFileTypes]
  );
  const activeCarePlanDocument = useMemo(
    () => pickNewestCarePlanDocument(uploadedCarePlanDocuments),
    [uploadedCarePlanDocuments]
  );
  const activeCarePlanKind = useMemo(
    () =>
      resolveActiveCarePlanKind({
        hasForm: Boolean(activeCarePlan),
        hasDocument: Boolean(activeCarePlanDocument),
        formCreatedAt: activeCarePlan?.createdAt,
        formSubmittedAt: activeCarePlan?.submittedAt,
        documentUpdatedAt: activeCarePlanDocument?.updatedAt,
        documentCreatedAt: activeCarePlanDocument?.createdAt,
        documentUploadDate: activeCarePlanDocument?.uploadDate
      }),
    [activeCarePlan, activeCarePlanDocument]
  );
  const displayedCarePlanHistory = useMemo(() => {
    if (activeCarePlanKind !== 'document' || !activeCarePlan) {
      return carePlanHistory;
    }
    const alreadyListed = carePlanHistory.some(
      (row) => row.id === activeCarePlan.id
    );
    return alreadyListed
      ? carePlanHistory
      : [activeCarePlan, ...carePlanHistory];
  }, [activeCarePlanKind, activeCarePlan, carePlanHistory]);
  const carePlanSubmissionCount = activeCarePlan ? 1 : 0;

  const activeCategoryStatus = useMemo((): ClientFileCategoryStatus[] => {
    const today = getCurrentDateISO();
    return activeClientFileTypes.map((type: ClientFileTypeDTO) => {
      const isCarePlanCategory = type.name.trim().toLowerCase() === 'care plan';
      const categoryExpired =
        type.expirationDate !== null && type.expirationDate < today;

      const hasValidUploaded = uploadedFiles.some((file) => {
        const isCategoryMatch =
          file.clientFileTypeId === type.id ||
          (file.documentType ?? '').trim().toLowerCase() ===
            type.name.trim().toLowerCase();
        if (!isCategoryMatch) return false;
        const expirationDate = file.expirationDate ?? file.expiresAt;
        const isFileExpired = !!expirationDate && expirationDate < today;
        return !isFileExpired;
      });

      const hasValidStaged = stagedFiles.some((staged) => {
        const isCategoryMatch = staged.clientFileTypeId === type.id;
        if (!isCategoryMatch) return false;
        const isFileExpired =
          !!staged.expirationDate && staged.expirationDate < today;
        return !isFileExpired;
      });

      const hasCarePlanSubmission =
        isCarePlanCategory && carePlanSubmissionCount > 0;
      // Care Supports can be satisfied by a form submission or an uploaded document.
      const hasCategoryRequirementMet =
        (isCarePlanCategory && hasCarePlanSubmission) ||
        hasValidUploaded ||
        hasValidStaged;
      const isSatisfied = !categoryExpired && hasCategoryRequirementMet;
      return {
        id: type.id,
        name: type.name,
        isRequired: type.isRequired,
        isSatisfied
      };
    });
  }, [
    activeClientFileTypes,
    uploadedFiles,
    stagedFiles,
    carePlanSubmissionCount
  ]);

  const missingRequiredCategoryNames = useMemo(
    () =>
      activeCategoryStatus
        .filter((item) => item.isRequired && !item.isSatisfied)
        .map((item) => item.name),
    [activeCategoryStatus]
  );

  const { data: dspData, isSuccess: isDspListLoaded } = useGetUserList<UserDTO>(
    {
      userType: USER_ROLE.DSP,
      status: USER_STATUS.ACTIVE,
      columns: ['status'],
      limit: 500,
      page: 1
    }
  );

  const { data: responsiblePartyData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.RESPONSIBLE_PARTY,
    status: USER_STATUS.ACTIVE,
    columns: ['status'],
    limit: 500,
    page: 1
  });

  const dspOptions = useMemo(() => {
    const rows = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return rows
      .filter((u) => u.id && u.status === USER_STATUS.ACTIVE)
      .map((u) => ({
        value: u.id as string,
        label: combineName({ names: [u.firstName, u.lastName] })
      }));
  }, [dspData]);

  const responsiblePartyOptions = useMemo(() => {
    const rows =
      (responsiblePartyData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    const fromApi = rows
      .filter((u) => u.id && u.status === USER_STATUS.ACTIVE)
      .map((u) => ({
        value: u.id as string,
        label: combineName({ names: [u.firstName, u.lastName] })
      }));
    const known = new Set(fromApi.map((opt) => opt.value));
    return [
      ...fromApi,
      ...createdResponsiblePartyOptions.filter((opt) => !known.has(opt.value))
    ];
  }, [createdResponsiblePartyOptions, responsiblePartyData]);

  const activeDspIds = useMemo(
    () => new Set(dspOptions.map((option) => option.value)),
    [dspOptions]
  );

  const sensitiveInfoOptions = useMemo(
    () => [
      {
        value: 'yes',
        label: t('form.accessToSensitiveInformationYes')
      },
      {
        value: 'no',
        label: t('form.accessToSensitiveInformationNo')
      }
    ],
    [t]
  );

  const { data: ccResponse } = useGetCareCoordinatorList<CareCoordinatorDTO>({
    page: 1,
    limit: 500
  });

  const ccOptions = useMemo(() => {
    const rows =
      (ccResponse as PaginatedData<CareCoordinatorDTO> | undefined)?.rows ?? [];
    return rows
      .filter((c) => c.id)
      .map((c) => ({
        value: c.id as string,
        label: combineName({ names: [c.firstName, c.lastName] })
      }));
  }, [ccResponse]);

  const { mutateAsync: uploadAdminFile, isPending: isUploadPending } =
    useUploadAdminFile();
  const { mutateAsync: deletePersistedFile, isPending: isDeleteFilePending } =
    useDeleteFile();
  const {
    data: persistedReminderAssignmentsRaw,
    isLoading: isReminderAssignmentsLoading
  } = useGetClientReminderAssignments(clientId, isOpen && isEditMode);
  const persistedReminderAssignments = useMemo(
    () => asClientReminderAssignmentList(persistedReminderAssignmentsRaw),
    [persistedReminderAssignmentsRaw]
  );
  const {
    mutateAsync: updateClientReminderAssignments,
    isPending: isSavingReminderAssignments
  } = useUpdateClientReminderAssignments();

  const { data: carePlanTemplatesResponse } = useCarePlanTemplateListForClient(
    effectiveClientId ?? '',
    { enabled: isOpen && Boolean(effectiveClientId) }
  );
  const carePlanTemplates = useMemo(
    () =>
      Array.isArray(carePlanTemplatesResponse)
        ? carePlanTemplatesResponse
        : ((
            carePlanTemplatesResponse as
              | { data?: FormTemplateDTO[] }
              | undefined
          )?.data ?? []),
    [carePlanTemplatesResponse]
  );
  const availableCarePlanTemplates = useMemo(() => {
    const activeTemplateId = activeCarePlan
      ? getCarePlanTemplateId(activeCarePlan)
      : null;
    return carePlanTemplates.filter(
      (template) => template.id !== activeTemplateId
    );
  }, [carePlanTemplates, activeCarePlan]);
  const isCarePlanCategorySelectedInUploadModal = useMemo(() => {
    if (!isCategoryPickerOpen) return false;
    const selected = activeClientFileTypes.find(
      (type) => type.id === selectedCategoryId
    );
    return selected?.name.trim().toLowerCase() === 'care plan';
  }, [isCategoryPickerOpen, activeClientFileTypes, selectedCategoryId]);
  const { data: systemCarePlanItems } =
    useGetSystemConfigByCategory('CARE_PLAN_OPTION');
  const { data: carePlanCategoryItems } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );
  const carePlanCategoryColorByKey = useMemo(() => {
    const map = new Map<string, string>([
      ['CHECKLIST', '#DCFCE7'],
      ['SUPPORT_NEEDS_ADL_IADL', '#FFD6F5'],
      ['IDENTIFIED_RISKS', '#FECACA'],
      ['DESIRED_OUTCOMES_GOALS', '#BFDBFE']
    ]);
    for (const item of (carePlanCategoryItems as SystemConfigItem[]) ?? []) {
      const key = String(item.metadata?.key || '')
        .trim()
        .toUpperCase();
      const color = String(item.metadata?.color || '').trim();
      if (key && color) map.set(key, color);
    }
    return map;
  }, [carePlanCategoryItems]);
  const carePlanCategorySettingsByKey = useMemo(
    () =>
      buildCategorySettingsMap(
        (carePlanCategoryItems as SystemConfigItem[] | undefined) ?? []
      ),
    [carePlanCategoryItems]
  );
  const { data: schoolConfigItems } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.SCHOOL
  );
  const schoolOptions = useMemo(
    () =>
      ((schoolConfigItems as SystemConfigItem[]) ?? [])
        .filter((item) => item.isActive)
        .map((item) => ({
          label: item.label,
          value: item.label
        })),
    [schoolConfigItems]
  );
  const { data: selectedCarePlanTemplateDetail } = useFormTemplateDetail(
    selectedCarePlanTemplate?.id ?? '',
    {
      enabled:
        Boolean(selectedCarePlanTemplate?.id) &&
        (isCarePlanFormOpen || isCarePlanCategorySelectedInUploadModal)
    }
  );
  const {
    mutateAsync: createCarePlanSubmission,
    isPending: isCarePlanSubmitting
  } = useCreateFormSubmission();
  const {
    mutateAsync: deleteCarePlanSubmission,
    isPending: isCarePlanDeleting
  } = useDeleteFormSubmission();

  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isDirty }
  } = useForm<CreateClientSchemaType>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: yupResolver(
      clientSchema
    ) as unknown as Resolver<CreateClientSchemaType>,
    defaultValues: defaultForm
  });

  const { data: locationCountries = [] } = useLocationCountries(isOpen);
  const usCountryId = useMemo(
    () => locationCountries.find((country) => country.code === 'US')?.id,
    [locationCountries]
  );
  const { data: usStates = [] } = useLocationStates(usCountryId);
  resolveClientStateNameRef.current = (input) =>
    resolveStateDisplayName(usStates, input);
  const selectedFormState = watch('state');
  const matchedClientState = findStateOptionByName(usStates, selectedFormState);
  const watchedStreet = watch('address')?.trim() ?? '';
  const watchedPincode = watch('pincode')?.replace(/\D/g, '').slice(0, 5) ?? '';
  const debouncedStreet = useDebounce(watchedStreet, 400);

  const fetchCityStateFromZip = useCallback(
    async (zip: string) => {
      if (zipValidationInFlightRef.current) return;

      const street = getValues('address')?.trim() ?? '';
      const cleanZip = zip.replace(/\D/g, '').slice(0, 5);
      if (cleanZip.length !== 5) return;

      if (street.length >= 3) {
        const query = buildStreetAndZipQuery(street, cleanZip);
        if (query) {
          try {
            const details = await lookupAddressDetailsByQuery(query, cleanZip);
            if (details && streetGeocodeMatchesUserInput(street, details)) {
              applyAddressDetailsToForm(
                details,
                (name, value, options) =>
                  setValue(
                    name as keyof CreateClientSchemaType,
                    value,
                    options
                  ),
                {
                  city: 'city',
                  state: 'state',
                  zip: 'pincode',
                  county: 'county',
                  country: 'country'
                },
                (input) => resolveClientStateNameRef.current(input)
              );
              if (!details.country) {
                setValue('country', 'US', { shouldValidate: true });
              }
              clearErrors([
                'city',
                'state',
                'pincode',
                'address',
                'county',
                'country'
              ]);
              return;
            }
          } catch (err) {
            console.error('Error resolving street and zip:', err);
          }
        }
      }

      try {
        const place = await fetchCityStateFromZipCode(cleanZip);
        if (place) {
          setValue('city', place.city, { shouldValidate: true });
          setValue('state', resolveClientStateNameRef.current(place.state), {
            shouldValidate: true
          });
          setValue('county', place.county?.trim() ?? '', {
            shouldValidate: true,
            shouldDirty: true
          });
          setValue('country', 'US', { shouldValidate: true });
          clearErrors(['city', 'state', 'pincode', 'county']);
        }
      } catch (err) {
        console.error('Error fetching city/state from zip:', err);
      }
    },
    [clearErrors, getValues, setValue]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (debouncedStreet.length < 3 || watchedPincode.length !== 5) return;
    void fetchCityStateFromZip(watchedPincode);
  }, [debouncedStreet, watchedPincode, fetchCityStateFromZip, isOpen]);

  const applySuggestedAddress = async (suggestion: AddressSuggestion) => {
    setValue('address', suggestion.primary || suggestion.address, {
      shouldValidate: true,
      shouldDirty: true
    });
    try {
      const details = await addressAutocompleteRepository.details(
        suggestion.id
      );
      if (!details) return;

      applyAddressDetailsToForm(
        details,
        (name, value, options) =>
          setValue(name as keyof CreateClientSchemaType, value, options),
        {
          address: 'address',
          city: 'city',
          state: 'state',
          zip: 'pincode',
          county: 'county',
          country: 'country'
        },
        (input) => resolveClientStateNameRef.current(input)
      );
      if (!details.country) {
        setValue('country', 'US', { shouldValidate: true });
      }
      clearErrors(['city', 'state', 'pincode', 'address', 'county', 'country']);
    } catch (err) {
      console.error('Error resolving selected address:', err);
    }
  };

  const validateZipCode = async (
    values: CreateClientSchemaType
  ): Promise<string | null> => {
    zipValidationInFlightRef.current = true;
    setIsZipChecking(true);
    try {
      return await runSubmitAddressZipValidation({
        input: {
          street: values.address,
          zip: values.pincode,
          city: values.city,
          state: values.state
        },
        resolveStateName: (input) => resolveClientStateNameRef.current(input),
        setError,
        clearErrors,
        zipField: 'pincode',
        cityField: 'city',
        stateField: 'state'
      });
    } finally {
      zipValidationInFlightRef.current = false;
      setIsZipChecking(false);
    }
  };

  const {
    control: checklistControl,
    getValues: getChecklistValues,
    reset: resetChecklist
  } = useForm<ClientChecklistFormValues>({
    defaultValues: { carePlanItems: [], otherChecklistItems: [] }
  });

  const { fields, append, remove, update } = useFieldArray({
    control: checklistControl,
    name: 'carePlanItems',
    keyName: '_key'
  });

  const medicationSupportRequired = Boolean(watch('medicationSupportRequired'));
  const mileageAllowed = Boolean(watch('mileageAllowed'));
  const watchedDspIds = watch('dspIds');
  const assignedDspIds = useMemo(() => watchedDspIds ?? [], [watchedDspIds]);
  const hasResponsibleParty = Boolean(watch('hasResponsibleParty'));
  const dspsLivingWithClient = Boolean(watch('dspsLivingWithClient'));
  const assignedDspKey = assignedDspIds.join('|');
  const livingWithDspOptions = dspOptions.filter((option) =>
    assignedDspIds.includes(option.value)
  );

  const viewClientStatus = watch('status');
  const viewClientCcId = watch('careCoordinatorId');
  const viewClientNotes = watch('notes');

  const viewTeamSummary = useMemo(() => {
    const statusLabel =
      clientStatusOptions.find((o) => o.value === viewClientStatus)?.label ??
      '—';
    const dspLabels = dspOptions
      .filter((o) => (assignedDspIds ?? []).includes(o.value))
      .map((o) => o.label);
    const ccLabel =
      ccOptions.find((o) => o.value === viewClientCcId)?.label ??
      t('form.notAssigned');
    return {
      statusLabel,
      statusValue: viewClientStatus,
      dspLabels,
      ccLabel,
      notes: viewClientNotes?.trim()
    };
  }, [
    viewClientStatus,
    assignedDspIds,
    viewClientCcId,
    viewClientNotes,
    clientStatusOptions,
    dspOptions,
    ccOptions,
    t
  ]);

  const handleCreateResponsibleParty = () => {
    setIsCreateResponsiblePartyOpen(true);
  };

  const handleResponsiblePartyCreated = (user: {
    id: string;
    firstName: string;
    lastName: string;
  }) => {
    const label = combineName({ names: [user.firstName, user.lastName] });
    setCreatedResponsiblePartyOptions((prev) =>
      prev.some((opt) => opt.value === user.id)
        ? prev
        : [...prev, { value: user.id, label }]
    );
    setValue('hasResponsibleParty', true, {
      shouldDirty: true,
      shouldValidate: true
    });
    const current = getValues('responsiblePartyIds') ?? [];
    if (!current.includes(user.id)) {
      setValue('responsiblePartyIds', [...current, user.id], {
        shouldDirty: true,
        shouldValidate: true
      });
    }
  };

  useEffect(() => {
    const assigned = new Set(
      assignedDspKey.length > 0 ? assignedDspKey.split('|') : []
    );
    const current = getValues('livingWithDspIds') ?? [];
    const next = current.filter((id): id is string => assigned.has(id ?? ''));
    if (next.length !== current.length) {
      setValue('livingWithDspIds', next, {
        shouldDirty: true,
        shouldValidate: true
      });
    }
  }, [assignedDspKey, getValues, setValue]);

  const [isMedicationSupportDisableOpen, setIsMedicationSupportDisableOpen] =
    useState(false);
  const [activePrimaryTab, setActivePrimaryTab] =
    useState<ClientFormPrimaryTabId>(CLIENT_FORM_PRIMARY_TABS.information);
  const [documentsSubTab, setDocumentsSubTab] =
    useState<ClientFormDocumentsSubTabId>(CLIENT_FORM_DOCUMENTS_SUB_TABS.files);

  useEffect(() => {
    if (!isOpen) {
      setActivePrimaryTab(CLIENT_FORM_PRIMARY_TABS.information);
      setDocumentsSubTab(CLIENT_FORM_DOCUMENTS_SUB_TABS.files);
    }
  }, [isOpen]);
  const { data: medicationSupportAccess } = useMedicationSupportAccess(
    isOpen && medicationSupportRequired
      ? (effectiveClientId ?? undefined)
      : undefined
  );
  const {
    mutateAsync: setMedicationSupportEnabled,
    isPending: isMedicationSupportToggling
  } = useSetMedicationSupportEnabled();

  // Persisted on toggle so the shared link can be generated without saving the form.
  const persistMedicationSupportRequired = async (enabled: boolean) => {
    setValue('medicationSupportRequired', enabled, {
      shouldDirty: !effectiveClientId
    });
    if (!effectiveClientId) return;
    try {
      await setMedicationSupportEnabled({
        patientId: effectiveClientId,
        enabled
      });
    } catch {
      setValue('medicationSupportRequired', !enabled, { shouldDirty: false });
    }
  };

  const handleMedicationSupportToggle = (enabled: boolean) => {
    const hasSharedAccess = Boolean(
      medicationSupportAccess?.hasPassword ||
      medicationSupportAccess?.tokenPresent
    );
    if (!enabled && effectiveClientId && hasSharedAccess) {
      setIsMedicationSupportDisableOpen(true);
      return;
    }
    void persistMedicationSupportRequired(enabled);
  };

  const handleConfirmDisableMedicationSupport = async () => {
    await persistMedicationSupportRequired(false);
    setIsMedicationSupportDisableOpen(false);
  };

  const {
    fields: otherChecklistFields,
    append: appendOtherChecklist,
    remove: removeOtherChecklist,
    update: updateOtherChecklist
  } = useFieldArray({
    control: checklistControl,
    name: 'otherChecklistItems',
    keyName: '_key'
  });

  /** Checklist tab has edits not yet saved via PUT checklist-items. */
  const isChecklistDirty = useMemo(
    () =>
      clientChecklistRowsKey(
        fields as unknown as CarePlanItemFormRow[],
        otherChecklistFields as unknown as CarePlanItemFormRow[],
        customOptions
      ) !== checklistBaselineKey,
    [fields, otherChecklistFields, customOptions, checklistBaselineKey]
  );

  const carePlanSystemItems = useMemo<SystemConfigItem[]>(
    () =>
      Array.isArray(systemCarePlanItems)
        ? (systemCarePlanItems as SystemConfigItem[])
        : [],
    [systemCarePlanItems]
  );
  const carePlanCategoryConfigItems = useMemo<SystemConfigItem[]>(
    () => (carePlanCategoryItems as SystemConfigItem[]) ?? [],
    [carePlanCategoryItems]
  );
  const addedCarePlanLabelKeys = useMemo(
    () => fields.map((f) => carePlanLabelKey(f.label)),
    [fields]
  );

  useEffect(() => {
    if (!isOpen) setFilePendingDelete(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setStagedFiles([]);
      setCreatedClientId(null);
      setProfileImageFile(null);
      setPersistedProfileImageUrl(null);
      setProfileImageAction('unchanged');
      setIsProfileImageLoading(false);
      setEditingCarePlanIndex(null);
      setEditCarePlanLabel('');
      setPendingUploadFiles([]);
      setRequiredWarningState(null);
      setIsCategoryPickerOpen(false);
      setIsCarePlanPickerOpen(false);
      setIsCarePlanItemPickerOpen(false);
      setSelectedCarePlanTemplateId('');
      setIsCarePlanFormOpen(false);
      setIsCarePlanViewOpen(false);
      setSelectedCarePlanTemplate(null);
      setSelectedCarePlanSubmission(null);
      setIsChecklistOpen(false);
      setIsLinkChecklistOpen(false);
      setViewLinkedChecklistItem(null);
      setIsGenerateChecklistOpen(false);
      setChecklistDeepLinkJobId(null);
    }
  }, [isOpen]);

  // Tray / notification links open the generator on a specific job.
  useEffect(() => {
    if (!isOpen || !effectiveClientId || !checklistJobParam) return;
    setChecklistDeepLinkJobId(checklistJobParam);
    setIsGenerateChecklistOpen(true);
    setSearchParams(
      (params) => {
        params.delete(CLIENT_CHECKLIST_JOB_QUERY_PARAM);
        return params;
      },
      { replace: true }
    );
  }, [checklistJobParam, effectiveClientId, isOpen, setSearchParams]);

  const closeGenerateChecklist = () => {
    setIsGenerateChecklistOpen(false);
    setChecklistDeepLinkJobId(null);
  };

  const [documentPrefill] = useState<PendingClientDocumentPrefill | null>(
    () => (isEditMode ? null : peekPendingClientDocumentPrefill())
  );
  const [unmatchedPrefillSchool, setUnmatchedPrefillSchool] = useState<
    string | null
  >(null);

  const applyDocumentPrefill = useCallback(
    (prefill: PendingClientDocumentPrefill) => {
      const values = buildClientFormPrefill(prefill.result.fields);
      const opts = { shouldDirty: true, shouldValidate: true } as const;
      const textKeys = [
        'firstName',
        'lastName',
        'primaryContactName',
        'address',
        'buildingNumber',
        'apartmentNumber',
        'city',
        'pincode',
        'county',
        'notes'
      ] as const;
      for (const key of textKeys) {
        const value = values[key];
        if (value) setValue(key, value, opts);
      }
      if (values.phone) {
        setValue('phone', formatPhoneInput(values.phone), opts);
      }
      if (values.primaryContactPhone) {
        setValue(
          'primaryContactPhone',
          formatPhoneInput(values.primaryContactPhone),
          opts
        );
      }
      if (values.state) {
        setValue(
          'state',
          resolveClientStateNameRef.current(values.state),
          opts
        );
      }
      if (
        canSetHoursFields &&
        typeof values.monthlyHoursAllocation === 'number'
      ) {
        setValue('monthlyHoursAllocation', values.monthlyHoursAllocation, opts);
      }
      setUnmatchedPrefillSchool(values.school ?? null);
    },
    [canSetHoursFields, setValue]
  );
  const applyDocumentPrefillRef = useRef(applyDocumentPrefill);
  applyDocumentPrefillRef.current = applyDocumentPrefill;

  useEffect(() => {
    if (isOpen && !isEditMode) {
      reset(defaultForm);
      setReminderAssignments([]);
      setProfileImageAction('unchanged');
      setPersistedProfileImageUrl(null);
      if (documentPrefill) {
        applyDocumentPrefillRef.current(documentPrefill);
        clearPendingClientDocumentPrefill();
      }
    }
  }, [isOpen, isEditMode, reset, documentPrefill]);

  // School is a select fed by system config; match once its options load.
  useEffect(() => {
    if (!unmatchedPrefillSchool || schoolOptions.length === 0) return;
    const match = matchPrefillOption(unmatchedPrefillSchool, schoolOptions);
    if (match) {
      setValue('school', match, { shouldDirty: true, shouldValidate: true });
      setUnmatchedPrefillSchool(null);
    }
  }, [schoolOptions, setValue, unmatchedPrefillSchool]);

  const prefillStatus = useCallback(
    (key: ClientPrefillFieldKey) => {
      if (!documentPrefill) return null;
      if (key === 'school' && unmatchedPrefillSchool) return 'low' as const;
      return getClientPrefillFieldStatus(documentPrefill.result.fields?.[key]);
    },
    [documentPrefill, unmatchedPrefillSchool]
  );

  const flaggedPrefillLabels = useMemo(() => {
    if (!documentPrefill) return [];
    const labelKeys: Record<ClientPrefillFieldKey, string> = {
      firstName: 'form.firstName',
      lastName: 'form.lastName',
      phone: 'form.phone',
      address: 'form.address',
      buildingNumber: 'form.buildingNumber',
      apartmentNumber: 'form.apartmentNumber',
      county: 'common:location.county',
      school: 'form.school',
      primaryContactName: 'form.primaryContactName',
      primaryContactPhone: 'form.primaryContactPhone',
      monthlyHoursAllocation: 'form.totalAllocatedHours',
      notes: 'form.notes'
    };
    const flagged = new Set(
      getFlaggedClientPrefillFields(documentPrefill.result.fields).filter(
        (key) =>
          PREFILL_ALWAYS_FLAG_KEYS.has(key) || prefillStatus(key) === 'low'
      )
    );
    if (unmatchedPrefillSchool) flagged.add('school');
    return [...flagged].map((key) => t(labelKeys[key]));
  }, [documentPrefill, prefillStatus, t, unmatchedPrefillSchool]);

  useEffect(() => {
    if (!isOpen || !isEditMode) return;
    setReminderAssignments(
      persistedReminderAssignments.map((assignment) => ({
        reminderId: assignment.reminderId,
        beginningOfShift: assignment.beginningOfShift,
        endOfShift: assignment.endOfShift,
        intervalHours: assignment.intervalHours ?? null
      }))
    );
  }, [isOpen, isEditMode, persistedReminderAssignments]);

  useEffect(() => {
    if (isOpen && isEditMode) {
      setCreatedClientId(null);
    }
  }, [isOpen, isEditMode]);

  useEffect(() => {
    if (stagedFiles.length > 0) {
      stagedFilesListRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [stagedFiles.length]);

  useEffect(() => {
    if (!isEditMode || !clientData) return;
    const rawData = ((
      clientData as unknown as { data?: Record<string, unknown> }
    )?.data ?? clientData) as Record<string, unknown>;
    const raw = rawData;
    loadedAvailableHoursRef.current = readClientAvailableHours(raw);
    const assignedDspIds = Array.isArray(raw.dspIds)
      ? (raw.dspIds as string[])
      : Array.isArray(raw.dspId)
        ? (raw.dspId as string[])
        : [];
    const visibleAssignedDspIds = isDspListLoaded
      ? assignedDspIds.filter((id) => activeDspIds.has(id))
      : assignedDspIds;
    const visibleAssignedDspIdSet = new Set(visibleAssignedDspIds);
    const livingWithDspIds = (
      Array.isArray(raw.livingWithDspIds)
        ? (raw.livingWithDspIds as string[])
        : []
    ).filter(
      (id) =>
        visibleAssignedDspIdSet.has(id) &&
        (!isDspListLoaded || activeDspIds.has(id))
    );
    const responsiblePartyIds = Array.isArray(raw.responsiblePartyIds)
      ? (raw.responsiblePartyIds as string[])
      : [];
    const { streetAddress, city, state, pincode, country } = parseFullAddress(
      (raw.address as string) ?? ''
    );

    reset({
      firstName: (raw.firstName as string) ?? '',
      lastName: (raw.lastName as string) ?? '',
      phone: (raw.phone as string) ?? '',
      primaryContactName: (raw.primaryContactName as string) ?? '',
      primaryContactPhone: (raw.primaryContactPhone as string) ?? '',
      address: streetAddress,
      buildingNumber: (raw.buildingNumber as string) ?? '',
      apartmentNumber: (raw.apartmentNumber as string) ?? '',
      city,
      state: resolveClientStateNameRef.current(state),
      pincode,
      country,
      county: (raw.county as string) ?? '',
      _locationCountyRequired: false,
      school: (raw.school as string) ?? '',
      notes: (raw.notes as string) ?? '',
      availableHours:
        raw.availableHours === null || raw.availableHours === undefined
          ? undefined
          : Number(raw.availableHours),
      dateOfService:
        raw.dateOfService == null
          ? null
          : String(raw.dateOfService).slice(0, 10),
      monthlyHoursAllocation:
        raw.monthlyHoursAllocation === null ||
        raw.monthlyHoursAllocation === undefined
          ? null
          : Number(raw.monthlyHoursAllocation),
      availableMiles:
        raw.availableMiles === null || raw.availableMiles === undefined
          ? null
          : Number(raw.availableMiles),
      monthlyMilesAllocation:
        raw.monthlyMilesAllocation === null ||
        raw.monthlyMilesAllocation === undefined
          ? null
          : Number(raw.monthlyMilesAllocation),
      status: (raw.status as string) ?? '',
      careCoordinatorId: (raw.careCoordinatorId as string) ?? '',
      evvException: Boolean(raw.evvException),
      allowTwoToOneCare: Boolean(raw.allowTwoToOneCare),
      allowThreeToOneCare: Boolean(raw.allowThreeToOneCare),
      mileageAllowed: Boolean(raw.mileageAllowed),
      medicationSupportRequired: Boolean(raw.medicationSupportRequired),
      dspIds: visibleAssignedDspIds,
      dspsLivingWithClient: livingWithDspIds.length > 0,
      livingWithDspIds,
      hasResponsibleParty: responsiblePartyIds.length > 0,
      responsiblePartyIds,
      accessToSensitiveInformation: Boolean(raw.accessToSensitiveInformation),
      // The checklist loads and saves on its own tab (GET/PUT checklist-items).
      carePlanItems: [],
      otherChecklistItems: [],
      safeZones: parseSafeZones(raw.safeZones)
    });
  }, [activeDspIds, clientData, isDspListLoaded, isEditMode, reset]);

  /**
   * Checklist tab: hydrate from GET /patient/:id/checklist-items. Re-runs when
   * the stored checklist changes (first load and after each save).
   */
  const checklistStoredKey = useMemo(
    () =>
      stableStringify({
        labels: checklistState?.carePlanLabels ?? null,
        customOptions: checklistState?.carePlanCustomOptions ?? null
      }),
    [checklistState]
  );
  useEffect(() => {
    if (!isOpen || !isEditMode || !checklistState) return;
    const storedLabels = Array.isArray(checklistState.carePlanLabels)
      ? checklistState.carePlanLabels
      : [];
    const storedOptions = Array.isArray(checklistState.carePlanCustomOptions)
      ? checklistState.carePlanCustomOptions
      : [];
    persistedChecklistRef.current = storedLabels;
    const { carePlanItems, otherChecklistItems } =
      parseClientChecklistRows(storedLabels);
    resetChecklist({
      carePlanItems: carePlanItems as CreateClientSchemaType['carePlanItems'],
      otherChecklistItems:
        otherChecklistItems as CreateClientSchemaType['otherChecklistItems']
    });
    setChecklistBaselineKey(
      clientChecklistRowsKey(carePlanItems, otherChecklistItems, storedOptions)
    );
    setCustomOptions(storedOptions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checklistStoredKey, isOpen, isEditMode, resetChecklist]);

  useEffect(() => {
    if (!isOpen || !isEditMode || !clientId || !clientData) return;

    const rawData = ((
      clientData as unknown as { data?: Record<string, unknown> }
    )?.data ?? clientData) as Record<string, unknown>;
    const profileImageFileId =
      typeof rawData.profileImageFileId === 'string' &&
      rawData.profileImageFileId.length > 0
        ? rawData.profileImageFileId
        : null;

    setProfileImageAction('unchanged');
    setProfileImageFile(null);

    if (!profileImageFileId) {
      setPersistedProfileImageUrl(null);
      setIsProfileImageLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setIsProfileImageLoading(true);

    void fetchPatientProfileImageBlob(clientId)
      .then(({ blob }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPersistedProfileImageUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setPersistedProfileImageUrl(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsProfileImageLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [clientData, clientId, isEditMode, isOpen]);

  const profileImagePreviewUrl = useMemo(() => {
    if (!profileImageFile) return persistedProfileImageUrl;
    return URL.createObjectURL(profileImageFile);
  }, [persistedProfileImageUrl, profileImageFile]);

  useEffect(() => {
    return () => {
      if (profileImagePreviewUrl && profileImageFile) {
        URL.revokeObjectURL(profileImagePreviewUrl);
      }
    };
  }, [profileImageFile, profileImagePreviewUrl]);

  useEffect(() => {
    if (!isCategoryPickerOpen) {
      setSelectedCategoryId('');
      setPendingUploadFiles([]);
      setSelectedCarePlanTemplateId('');
      setCarePlanInputMode('form');
      setIsCarePlanReplaceConfirmOpen(false);
      setIsCategoryDropzoneDragging(false);
      const todayIso = getCurrentDateISO();
      setUploadEffectiveDate(todayIso);
      setUploadExpirationDate(addCalendarYearsToDateISO(todayIso, 1));
    }
  }, [isCategoryPickerOpen]);

  useEffect(() => {
    if (
      !isCategoryPickerOpen ||
      carePlanInputMode !== 'document' ||
      pendingUploadFiles.length === 0
    ) {
      setPendingCarePlanPdfPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    const file = pendingUploadFiles[0];
    if (!file || file.type !== 'application/pdf') {
      setPendingCarePlanPdfPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    const url = URL.createObjectURL(file);
    setPendingCarePlanPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isCategoryPickerOpen, carePlanInputMode, pendingUploadFiles]);

  const buildApiPayload = useCallback(
    (values: CreateClientSchemaType): PatientWritePayload => {
      // The Care Supports Checklist is saved from its own tab
      // (PUT /patient/:id/checklist-items), never with the client fields.
      const fullAddress = [
        formatClientStreetLine(values),
        values.city.trim(),
        `${values.state.trim()} ${values.pincode.trim()}`,
        values.country.trim()
      ]
        .filter(Boolean)
        .join(', ');

      return {
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone?.trim() || undefined,
        primaryContactName: values.primaryContactName?.trim() || null,
        primaryContactPhone: values.primaryContactPhone?.trim() || null,
        address: fullAddress,
        buildingNumber: values.buildingNumber?.trim() || null,
        apartmentNumber: values.apartmentNumber?.trim() || null,
        county: values.county?.trim() || undefined,
        school: values.school?.trim() || null,
        notes: values.notes?.trim() || undefined,
        dspIds: values.dspIds ?? [],
        livingWithDspIds: values.dspsLivingWithClient
          ? (values.livingWithDspIds ?? []).filter((id): id is string => {
              const assigned = new Set(values.dspIds ?? []);
              return Boolean(id) && assigned.has(id);
            })
          : [],
        responsiblePartyIds: values.hasResponsibleParty
          ? (values.responsiblePartyIds ?? [])
          : [],
        accessToSensitiveInformation: values.hasResponsibleParty
          ? Boolean(values.accessToSensitiveInformation)
          : false,
        availableHours: Number(values.availableHours),
        dateOfService: values.dateOfService?.trim() || null,
        monthlyHoursAllocation:
          values.monthlyHoursAllocation === null ||
          values.monthlyHoursAllocation === undefined
            ? null
            : Number(values.monthlyHoursAllocation),
        ...(values.availableMiles === null ||
        values.availableMiles === undefined
          ? {}
          : { availableMiles: Number(values.availableMiles) }),
        ...(values.monthlyMilesAllocation === null ||
        values.monthlyMilesAllocation === undefined
          ? {}
          : { monthlyMilesAllocation: Number(values.monthlyMilesAllocation) }),
        ...(values.status?.trim() && { status: values.status.trim() }),
        ...(values.careCoordinatorId?.trim() && {
          careCoordinatorId: values.careCoordinatorId.trim()
        }),
        ...(profileImageAction === 'remove' && !profileImageFile
          ? { profileImageFileId: null }
          : {}),
        evvException: Boolean(values.evvException),
        allowThreeToOneCare: Boolean(values.allowThreeToOneCare),
        // 3:1 care includes 2:1, so turning 3:1 on always turns 2:1 on.
        allowTwoToOneCare:
          Boolean(values.allowThreeToOneCare) ||
          Boolean(values.allowTwoToOneCare),
        mileageAllowed: Boolean(values.mileageAllowed),
        medicationSupportRequired: Boolean(values.medicationSupportRequired),
        safeZones: (values.safeZones ?? []).map((zone) => ({
          id: zone.id,
          label: zone.label.trim(),
          address: zone.address.trim(),
          latitude: Number(zone.latitude),
          longitude: Number(zone.longitude)
        }))
      };
    },
    [profileImageAction, profileImageFile]
  );

  const requestChecklistChangeReason = useCallback(
    (changes: ChecklistItemChange[]) =>
      new Promise<string | null>((resolve) => {
        setChecklistReasonPrompt({ changes, resolve });
      }),
    []
  );

  const closeChecklistReasonPrompt = (reason: string | null) => {
    checklistReasonPrompt?.resolve(reason);
    setChecklistReasonPrompt(null);
  };

  /**
   * Checklist tab save: PUT /patient/:id/checklist-items with the whole list.
   * When the checklist changed, asks "why" first and sends it as
   * `changeReason`. Resolves `false` when cancelled or the save failed.
   */
  const saveChecklist = async (): Promise<boolean> => {
    if (!clientId) return false;
    const values = getChecklistValues();
    const invalidTiming = findInvalidChecklistTiming([
      ...((values.carePlanItems as CarePlanItemFormRow[] | undefined) ?? []),
      ...((values.otherChecklistItems as CarePlanItemFormRow[] | undefined) ??
        [])
    ]);
    if (invalidTiming) {
      showToast(
        `${parseCarePlanLabelText(invalidTiming.row.label)}: ${t(
          `form.carePlanTable.timingErrors.${invalidTiming.error}`,
          {
            min: CARE_PLAN_INTERVAL_DAYS_MIN,
            max: CARE_PLAN_INTERVAL_DAYS_MAX
          }
        )}`,
        'ERROR'
      );
      return false;
    }
    const labels = buildClientChecklistLabels(
      values.carePlanItems as CarePlanItemFormRow[] | undefined,
      values.otherChecklistItems as CarePlanItemFormRow[] | undefined,
      { categoryColorByKey: carePlanCategoryColorByKey }
    );
    let data: ReplacePatientChecklistPayload = {
      carePlanLabels: withChecklistAiHints(
        labels,
        aiChecklistOriginalsRef.current,
        persistedChecklistRef.current
      ),
      carePlanCustomOptions: customOptions
    };
    const changes = buildClientChecklistChanges(
      persistedChecklistRef.current,
      data.carePlanLabels,
      aiChecklistOriginalsRef.current
    );
    if (changes.length > 0) {
      const reason = await requestChecklistChangeReason(changes);
      if (reason === null) return false;
      data = { ...data, changeReason: reason };
    }

    try {
      try {
        await replaceChecklist({ patientId: clientId, data });
      } catch (error) {
        // The API found checklist changes we did not: ask, then send again.
        const serverChanges = getChecklistChangeReasonRequiredChanges(error);
        if (serverChanges === null || data.changeReason) throw error;
        const reason = await requestChecklistChangeReason(serverChanges);
        if (reason === null) return false;
        data = { ...data, changeReason: reason };
        await replaceChecklist({ patientId: clientId, data });
      }
    } catch (error) {
      showToast(
        getApiErrorMessage(error, t('checklistTab.saveFailed')),
        'ERROR'
      );
      return false;
    }

    aiChecklistOriginalsRef.current = new Map();
    showToast(t('checklistTab.saved'), 'SUCCESS');
    return true;
  };

  /**
   * PUT /patient/:id answered 409: the hours balance changed since the form
   * loaded (e.g. a clock-out deducted hours). Reload the current balance into
   * the form (keeping the admin's other edits) so the next save is based on it.
   */
  const reloadAvailableHoursAfterConflict = useCallback(
    async (id: string | undefined, error: unknown) => {
      let current = parseConflictCurrentHours(error);
      if (id) {
        try {
          const response = await patientRepository.getPatientById(id);
          const fresh = readClientAvailableHours(response.data);
          if (fresh !== null) current = fresh;
        } catch {
          // Fall back to the balance reported in the 409 message.
        }
        queryClient.invalidateQueries({
          queryKey: [PATIENT_KEYS_NAME.HOURS_HISTORY, id]
        });
        queryClient.invalidateQueries({
          queryKey: patientQueryKeyMap.patientList()
        });
      }
      if (current !== null) {
        loadedAvailableHoursRef.current = current;
        setValue('availableHours', current, {
          shouldDirty: false,
          shouldValidate: true
        });
      }
      showToast(t('form.availableHoursConflictReloaded'), 'ERROR');
    },
    [queryClient, setValue, t]
  );

  const performSubmit = async (
    values: CreateClientSchemaType,
    allowMissingRequired: boolean
  ) => {
    if (!allowMissingRequired && missingRequiredCategoryNames.length > 0) {
      setRequiredWarningState({
        missingCategories: missingRequiredCategoryNames,
        pendingValues: values
      });
      return;
    }

    const zipValidationMessage = await validateZipCode(values);
    if (zipValidationMessage) {
      showToast(zipValidationMessage, 'ERROR');
      return;
    }

    const payload = buildApiPayload(values);
    const updatePayload = withExpectedAvailableHours(
      payload,
      loadedAvailableHoursRef.current
    );

    let targetId: string | undefined = clientId ?? createdClientId ?? undefined;

    try {
      if (clientId) {
        await updatePatientMutation({ id: clientId, data: updatePayload });
        loadedAvailableHoursRef.current = Number(payload.availableHours);
        targetId = clientId;
      } else if (createdClientId) {
        await updatePatientMutation({
          id: createdClientId,
          data: updatePayload
        });
        loadedAvailableHoursRef.current = Number(payload.availableHours);
        targetId = createdClientId;
      } else {
        const created = await createClient(payload);
        const newId = getCreatedIdFromResponse(created);
        if (!newId) {
          showToast(t('form.clientSavedWithoutId'), 'ERROR');
          return;
        }
        loadedAvailableHoursRef.current = Number.isFinite(
          Number(payload.availableHours)
        )
          ? Number(payload.availableHours)
          : null;
        setCreatedClientId(newId);
        targetId = newId;
      }

      // Only update tags if they have changed from the original state
      if (
        targetId &&
        JSON.stringify([...originalTagIds].sort()) !==
          JSON.stringify([...tagIds].sort())
      ) {
        queryClient.invalidateQueries({
          queryKey: patientQueryKeyMap.getClientById(targetId)
        });
        try {
          await tagsRepository.replaceAssignments('patient', targetId, tagIds);
          invalidateTagAssignments('patient', targetId);
        } catch (e) {
          console.error('Failed to save client tags', e);
          showToast(
            'Client was saved, but tags could not be updated. Please try again.',
            'ERROR'
          );
          return;
        }
        await updateClientReminderAssignments({
          clientId: targetId,
          assignments: reminderAssignments
        });
      }

      if (stagedFiles.length > 0) {
        if (!targetId) {
          showToast(t('form.cannotUploadFilesWithoutClientId'), 'ERROR');
          return;
        }
        let uploadedCarePlanDocument = false;
        for (const stagedFile of stagedFiles) {
          const formData = new FormData();
          formData.append('relatedEntityType', 'PATIENT');
          formData.append('relatedEntityId', targetId);
          formData.append('clientFileTypeId', stagedFile.clientFileTypeId);
          formData.append('documentType', stagedFile.categoryName);
          formData.append('effectiveDate', stagedFile.effectiveDate);
          formData.append('expirationDate', stagedFile.expirationDate);
          formData.append('expiresAt', stagedFile.expirationDate);
          formData.append('files', stagedFile.file);
          await uploadAdminFile(formData);
          if (stagedFile.categoryName.trim().toLowerCase() === 'care plan') {
            uploadedCarePlanDocument = true;
          }
        }
        if (
          uploadedCarePlanDocument &&
          replaceActiveCarePlanOnSave &&
          activeCarePlan?.id
        ) {
          try {
            await deleteCarePlanSubmission(activeCarePlan.id);
          } catch {
            showToast(t('form.carePlanArchiveFailed'), 'ERROR');
          }
        }
        setReplaceActiveCarePlanOnSave(false);
      }

      if (targetId && profileImageFile) {
        const profileImageFormData = new FormData();
        profileImageFormData.append('relatedEntityType', 'PATIENT');
        profileImageFormData.append('relatedEntityId', targetId);
        profileImageFormData.append('documentType', 'Profile Image');
        profileImageFormData.append('files', profileImageFile);
        const uploadResponse = await uploadAdminFile(profileImageFormData);
        const uploadedProfileImageId =
          getUploadedFileIdFromResponse(uploadResponse);
        if (!uploadedProfileImageId) {
          showToast(t('form.profileImageMissingFileId'), 'ERROR');
          return;
        }
        await updatePatientMutation({
          id: targetId,
          data: { profileImageFileId: uploadedProfileImageId }
        });
      }

      setStagedFiles([]);
      setCreatedClientId(null);
      setProfileImageFile(null);
      setPersistedProfileImageUrl(null);
      setProfileImageAction('unchanged');
      setOriginalTagIds([...tagIds]);
      showToast(
        clientId || createdClientId
          ? t('form.clientUpdatedSuccess')
          : t('form.clientCreatedSuccess'),
        'SUCCESS'
      );
      if (targetId && !clientId) {
        navigate(
          ROUTES.ADMIN_EDIT_CLIENT.navigatePath?.(targetId) ??
            ROUTES.ADMIN_CLIENT_MANAGEMENT.path,
          { replace: true }
        );
      }
    } catch (error) {
      if (isAvailableHoursConflictError(error)) {
        await reloadAvailableHoursAfterConflict(
          targetId ?? clientId ?? createdClientId ?? undefined,
          error
        );
        return;
      }
      handleEntityPhoneSubmitError(error, setError);
    }
  };

  const handleSelectProfileImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    const picked = Array.from(files).slice(0, 1);
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      FILE_MAGIC_PROFILE.shiftPhotos
    );

    if (rejected.length > 0) {
      showToast(rejected[0].message, 'ERROR');
    }

    const nextFile = accepted[0];
    if (!nextFile) {
      return;
    }

    setProfileImageFile(nextFile);
    setPersistedProfileImageUrl(null);
    setProfileImageAction('replace');
  };

  const handleRemoveProfileImage = () => {
    setProfileImageFile(null);
    setPersistedProfileImageUrl(null);
    setProfileImageAction('remove');
  };

  const onSubmit: SubmitHandler<CreateClientSchemaType> = async (values) => {
    await performSubmit(values, false);
  };

  const validateUploadDates = () => {
    const todayIso = getCurrentDateISO();
    if (uploadExpirationDate < todayIso) {
      showToast(t('form.expirationDatePast'), 'ERROR');
      return false;
    }
    if (uploadExpirationDate < uploadEffectiveDate) {
      showToast(t('form.expirationBeforeEffective'), 'ERROR');
      return false;
    }
    return true;
  };

  const handleUploadClick = useCallback(() => {
    if (!activeClientFileTypes.length) {
      showToast(t('form.noActiveFileCategories'), 'ERROR');
      return;
    }
    setIsCategoryPickerOpen(true);
  }, [activeClientFileTypes.length, t]);

  const stagePendingCategoryFiles = (selected: ClientFileTypeDTO) => {
    setStagedFiles((prev) => [
      ...prev,
      ...pendingUploadFiles.map((file) => ({
        file,
        clientFileTypeId: selected.id,
        categoryName: selected.name,
        uploadDate: getCurrentDateISO(),
        effectiveDate: uploadEffectiveDate,
        expirationDate: uploadExpirationDate
      }))
    ]);
    setIsCategoryPickerOpen(false);
    setIsCarePlanReplaceConfirmOpen(false);
  };

  const hasExistingActiveCarePlan = useMemo(() => {
    if (activeCarePlan) return true;
    const hasUploadedCarePlan = uploadedFiles.some((file) => {
      const categoryName =
        (file.clientFileTypeId
          ? fileCategoryNameById.get(file.clientFileTypeId)
          : null) ??
        file.documentType ??
        '';
      return categoryName.trim().toLowerCase() === 'care plan';
    });
    if (hasUploadedCarePlan) return true;
    return stagedFiles.some(
      (staged) => staged.categoryName.trim().toLowerCase() === 'care plan'
    );
  }, [activeCarePlan, uploadedFiles, fileCategoryNameById, stagedFiles]);

  const handleConfirmCategoryPick = () => {
    const selected = activeClientFileTypes.find(
      (row) => row.id === selectedCategoryId
    );
    if (!selected) {
      showToast(t('form.selectCategoryBeforeUpload'), 'ERROR');
      return;
    }
    if (!validateUploadDates()) {
      return;
    }
    const isCarePlanCategory =
      selected.name.trim().toLowerCase() === 'care plan';
    if (isCarePlanCategory && carePlanInputMode === 'form') {
      showToast(t('form.submitSelectedCarePlan'), 'SUCCESS');
      return;
    }

    if (pendingUploadFiles.length === 0) {
      showToast(t('form.uploadAtLeastOneFile'), 'ERROR');
      return;
    }

    if (isCarePlanCategory && carePlanInputMode === 'document') {
      if (hasExistingActiveCarePlan) {
        setIsCarePlanReplaceConfirmOpen(true);
        return;
      }
      setReplaceActiveCarePlanOnSave(false);
      stagePendingCategoryFiles(selected);
      return;
    }

    stagePendingCategoryFiles(selected);
  };

  const handleConfirmCarePlanDocumentReplace = () => {
    const selected = activeClientFileTypes.find(
      (row) => row.id === selectedCategoryId
    );
    if (!selected) {
      setIsCarePlanReplaceConfirmOpen(false);
      return;
    }
    setReplaceActiveCarePlanOnSave(true);
    stagePendingCategoryFiles(selected);
  };

  const handleAddCarePlanFromChecklist = useCallback(() => {
    if (!effectiveClientId) {
      showToast(t('form.saveClientBeforeCarePlan'), 'ERROR');
      return;
    }
    setIsCarePlanPickerOpen(true);
  }, [effectiveClientId, t]);

  const handleSelectCarePlanTemplate = (template: FormTemplateDTO) => {
    setSelectedCarePlanTemplate(template);
    setSelectedCarePlanSubmission(null);
    setIsCarePlanFormOpen(true);
    setIsCarePlanPickerOpen(false);
  };

  const handleCreateOrUpdateCarePlan = async (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => {
    if (!effectiveClientId || !selectedCarePlanTemplate) return;
    if (!validateUploadDates()) return;

    const appendFiles = (formData: FormData) => {
      Object.entries(filesByField).forEach(([fieldId, files]) => {
        files.forEach((file) => formData.append(fieldId, file));
      });
    };

    try {
      const formData = new FormData();
      formData.append('templateId', selectedCarePlanTemplate.id);
      formData.append('status', 'SUBMITTED');
      formData.append('entityType', 'CLIENT');
      formData.append('entityId', effectiveClientId);
      formData.append('data', JSON.stringify(data));
      appendFiles(formData);
      await createCarePlanSubmission(formData);
      showToast(t('form.carePlanSubmittedSuccess'), 'SUCCESS');
      setIsCarePlanFormOpen(false);
      setIsCategoryPickerOpen(false);
      setSelectedCarePlanTemplate(null);
      setSelectedCarePlanSubmission(null);
    } catch {
      showToast(t('form.carePlanSaveFailed'), 'ERROR');
    }
  };

  const handleViewCarePlanDocument = async (file: FileListRowDTO) => {
    try {
      const { blob } = await filesRepository.downloadToBlob(file.id);
      const typed =
        blob.type !== 'application/pdf'
          ? new Blob([blob], { type: 'application/pdf' })
          : blob;
      const url = URL.createObjectURL(typed);
      if (activeCarePlanPdfPreview?.url) {
        URL.revokeObjectURL(activeCarePlanPdfPreview.url);
      }
      setActiveCarePlanPdfPreview({
        url,
        title: file.originalFilename
      });
    } catch {
      showToast(t('form.carePlanOpenFailed'), 'ERROR');
    }
  };

  const handleViewCarePlan = (submission: FormSubmissionDTO) => {
    setSelectedCarePlanSubmission(submission);
    setIsCarePlanViewOpen(true);
  };

  const handleOpenVersionHistory = () => {
    if (!activeCarePlan || versionHistory.length === 0) return;
    setCarePlanVersionHistoryTitle(
      t('form.carePlanPastVersionsTitle', {
        name: activeCarePlan.template?.name ?? t('form.carePlan')
      })
    );
    setCarePlanVersionHistorySubmissions(versionHistory);
    setIsCarePlanVersionHistoryOpen(true);
  };

  const handleEditCarePlanTemplate = (submission: FormSubmissionDTO) => {
    const templateId = submission.templateId || submission.template?.id;
    if (!templateId) {
      showToast(t('form.carePlanTemplateNotFound'), 'ERROR');
      return;
    }
    onClose();
    navigate(ROUTES.ADMIN_FORM_BUILDER.path, { state: { templateId } });
  };

  const handleResubmitCarePlan = (submission: FormSubmissionDTO) => {
    const templateId = submission.templateId || submission.template?.id;
    if (!templateId) {
      showToast(t('form.carePlanTemplateNotFound'), 'ERROR');
      return;
    }
    setSelectedCarePlanSubmission(null);
    setSelectedCarePlanTemplate({
      id: templateId,
      name: submission.template?.name ?? t('form.carePlan'),
      currentVersion: submission.template?.currentVersion
    } as FormTemplateDTO);
    setIsCarePlanFormOpen(true);
  };

  const handleDeleteCarePlan = async (submissionId: string) => {
    try {
      await deleteCarePlanSubmission(submissionId);
      showToast(t('form.carePlanDeletedSuccess'), 'SUCCESS');
    } catch {
      showToast(t('form.carePlanDeleteFailed'), 'ERROR');
    }
  };

  const handleModalFileInputChange = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files?.length) return;
    const picked = Array.from(files);
    const selectedCategory = activeClientFileTypes.find(
      (row) => row.id === selectedCategoryId
    );
    const isCarePlanPdfUpload =
      carePlanInputMode === 'document' &&
      selectedCategory?.name.trim().toLowerCase() === 'care plan';
    const magicProfile = isCarePlanPdfUpload
      ? FILE_MAGIC_PROFILE.pdfOnly
      : FILE_MAGIC_PROFILE.documentsAndImages;
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      magicProfile
    );
    rejected.forEach(({ file, message }) => {
      showToast(`${file.name}: ${message}`, 'ERROR');
    });
    if (accepted.length > 0) {
      setPendingUploadFiles(
        isCarePlanPdfUpload ? accepted.slice(0, 1) : [...accepted]
      );
    }
    e.target.value = '';
  };

  const handleCategoryDropzoneDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsCategoryDropzoneDragging(false);
    const files = e.dataTransfer.files;
    if (!files?.length) return;
    const picked = Array.from(files);
    const selectedCategory = activeClientFileTypes.find(
      (row) => row.id === selectedCategoryId
    );
    const isCarePlanPdfUpload =
      carePlanInputMode === 'document' &&
      selectedCategory?.name.trim().toLowerCase() === 'care plan';
    const magicProfile = isCarePlanPdfUpload
      ? FILE_MAGIC_PROFILE.pdfOnly
      : FILE_MAGIC_PROFILE.documentsAndImages;
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      magicProfile
    );
    rejected.forEach(({ file, message }) => {
      showToast(`${file.name}: ${message}`, 'ERROR');
    });
    if (accepted.length > 0) {
      setPendingUploadFiles(
        isCarePlanPdfUpload ? accepted.slice(0, 1) : [...accepted]
      );
    }
  };

  const handleRemovePendingUploadFile = (index: number) => {
    setPendingUploadFiles((prev) =>
      prev.filter((_, fileIndex) => fileIndex !== index)
    );
  };

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleConfirmRequiredWarning = async () => {
    if (!requiredWarningState) return;
    const values = requiredWarningState.pendingValues;
    setRequiredWarningState(null);
    await performSubmit(values, true);
  };

  const handleDownloadPersisted = async (row: FileListRowDTO) => {
    try {
      await downloadFile(row.id, row.originalFilename);
    } catch {
      showToast(t('form.fileDownloadFailed'), 'ERROR');
    }
  };

  const handleConfirmRemovePersisted = async () => {
    if (!filePendingDelete) return;
    try {
      await deletePersistedFile(filePendingDelete.id);
      setFilePendingDelete(null);
    } catch {
      /* toast from mutation */
    }
  };

  const startEditCarePlan = (index: number, label: string) => {
    setEditingCarePlanIndex(index);
    setEditCarePlanLabel(label);
  };

  const commitEditCarePlan = (index: number) => {
    const trimmed = editCarePlanLabel.trim();
    const row = getChecklistValues(`carePlanItems.${index}`);
    if (trimmed && row) {
      update(index, { ...row, label: trimmed });
    }
    setEditingCarePlanIndex(null);
    setEditCarePlanLabel('');
  };

  const cancelEditCarePlan = () => {
    setEditingCarePlanIndex(null);
    setEditCarePlanLabel('');
  };

  const handleSaveChecklistItemLink = useCallback(
    async (itemId: string, link: CarePlanItemFormRow['documentLink']) => {
      const index = fields.findIndex((field) => field.id === itemId);
      if (index < 0) return;

      const currentItems = [...(getChecklistValues('carePlanItems') ?? [])];
      if (!currentItems[index]) return;

      const sanitizedLink = sanitizeCarePlanDocumentLink(link);
      if (link && !sanitizedLink) {
        showToast(
          'Checklist link is incomplete. Draw a full highlight on the PDF and try again.',
          'ERROR'
        );
        return;
      }

      const storedLabels = persistedChecklistRef.current;
      const canSaveItemNow =
        Boolean(clientId) &&
        !isChecklistDirty &&
        isStoredChecklistItem(storedLabels, itemId);

      if (clientId && canSaveItemNow) {
        const data = { documentLink: sanitizedLink ?? null };
        const nextLabels = withChecklistItemDocumentLink(
          storedLabels,
          itemId,
          sanitizedLink ?? null
        );
        const changes = buildClientChecklistChanges(storedLabels, nextLabels);
        let changeReason: string | undefined;
        if (changes.length > 0) {
          const reason = await requestChecklistChangeReason(changes);
          if (reason === null) return;
          changeReason = reason;
        }
        try {
          try {
            await updateChecklistItem({
              patientId: clientId,
              itemId,
              data: { ...data, ...(changeReason ? { changeReason } : {}) }
            });
          } catch (error) {
            const serverChanges = getChecklistChangeReasonRequiredChanges(error);
            if (serverChanges === null || changeReason) throw error;
            const reason = await requestChecklistChangeReason(serverChanges);
            if (reason === null) return;
            await updateChecklistItem({
              patientId: clientId,
              itemId,
              data: { ...data, changeReason: reason }
            });
          }
          if (sanitizedLink) {
            setIsLinkChecklistOpen(false);
          }
          showToast(
            sanitizedLink ? 'Checklist link saved.' : 'Checklist link removed.',
            'SUCCESS'
          );
        } catch (error) {
          showToast(
            getApiErrorMessage(error, 'Failed to save checklist link.'),
            'ERROR'
          );
        }
        return;
      }

      // Unsaved checklist edits (or a new item): keep the link with them; it
      // is stored by the Checklist tab Save.
      currentItems[index] = {
        ...currentItems[index],
        id: ensureCarePlanItemId(currentItems[index].id),
        documentLink: sanitizedLink
      };
      update(index, currentItems[index]);
      if (sanitizedLink) {
        setIsLinkChecklistOpen(false);
      }
      showToast(
        sanitizedLink
          ? t('checklistTab.linkSaveHint')
          : t('checklistTab.linkRemoveHint'),
        'SUCCESS'
      );
    },
    [
      fields,
      getChecklistValues,
      update,
      clientId,
      isChecklistDirty,
      requestChecklistChangeReason,
      updateChecklistItem,
      t
    ]
  );

  const carePlanItemsForLinking = useMemo(
    () =>
      fields.map((field) => ({
        id: field.id,
        label: parseCarePlanLabelText(field.label),
        actionable: true,
        frequencyKind: field.frequencyKind,
        intervalHours: field.intervalHours,
        timesPerDay: field.timesPerDay,
        intervalDays: field.intervalDays,
        dayOfWeek: field.dayOfWeek,
        commentRequired: field.commentRequired,
        timeRequired: field.timeRequired,
        commentHelpText: field.commentHelpText,
        timeHelpText: field.timeHelpText,
        category: field.category,
        categoryColor: field.categoryColor,
        frequency: field.frequency,
        documentLink: field.documentLink
      })) as CarePlanItemFormRow[],
    [fields]
  );

  const appendCarePlanSelections = (selections: CarePlanPickerSelection[]) => {
    // The field array does not refresh mid-loop, so labels picked in one batch
    // are deduped against a local set as well as the rows already on the form.
    const takenKeys = new Set(fields.map((f) => carePlanLabelKey(f.label)));
    const rows: NonNullable<CreateClientSchemaType['carePlanItems']> = [];
    const newCustomLabels: string[] = [];
    const parentIdsWithChildren =
      catalogParentIdsWithChildren(carePlanSystemItems);

    for (const selection of selections) {
      const label = selection.label.trim();
      const key = carePlanLabelKey(label);
      if (!label || takenKeys.has(key)) continue;

      const systemItem = selection.systemConfigId
        ? carePlanSystemItems.find(
            (item) => item.id === selection.systemConfigId
          )
        : undefined;
      // Parents that still have sub-items are headers, not checklist rows.
      if (systemItem && parentIdsWithChildren.has(systemItem.id)) continue;
      takenKeys.add(key);

      if (!systemItem) newCustomLabels.push(label);

      const requestedCategory =
        String(
          systemItem?.metadata?.categoryKey ??
            selection.categoryKey ??
            'CHECKLIST'
        )
          .trim()
          .toUpperCase() || 'CHECKLIST';
      const category = carePlanCategoryColorByKey.has(requestedCategory)
        ? requestedCategory
        : 'CHECKLIST';
      const defaults = getCategoryCompletionDefaults(
        carePlanCategorySettingsByKey.get(category)
      );
      // Admin "Time Required" / "Notes Required": the catalog item's own value
      // (inherited or overridden), else the category default for custom items.
      const categoryMetadata = carePlanCategoryConfigItems.find(
        (item) =>
          parseCarePlanCategorySettings(item.metadata).key === category
      )?.metadata;
      const notesRequired = resolveCarePlanRequirementState(
        'notesRequired',
        systemItem?.metadata,
        categoryMetadata
      ).value;
      const timeRequired = resolveCarePlanRequirementState(
        'timeRequired',
        systemItem?.metadata,
        categoryMetadata
      ).value;

      rows.push({
        id: crypto.randomUUID(),
        label,
        actionable: true,
        frequencyKind: 'ONCE_PER_SHIFT',
        commentRequired: notesRequired || defaults.commentRequired,
        timeRequired: timeRequired || defaults.timeRequired,
        commentHelpText: defaults.commentHelpText,
        timeHelpText: defaults.timeHelpText,
        category,
        categoryColor: carePlanCategoryColorByKey.get(category) ?? '#DCFCE7',
        frequency: ''
      });
    }

    if (newCustomLabels.length > 0) {
      setCustomOptions((prev) => {
        const lowerPrev = new Set(prev.map((o) => o.toLowerCase()));
        const additions = newCustomLabels.filter(
          (label) => !lowerPrev.has(label.toLowerCase())
        );
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    }

    if (rows.length > 0) append(rows);
  };

  const handleApplyGeneratedChecklist = (
    drafts: ClientChecklistSuggestionDraft[]
  ) => {
    const values = getChecklistValues();
    const existingItems = [
      ...(values.carePlanItems ?? []),
      ...(values.otherChecklistItems ?? [])
    ] as CarePlanItemFormRow[];
    const { rows, duplicateCount } = mapSelectedClientChecklistSuggestions(
      drafts,
      existingItems,
      undefined,
      carePlanCategoryColorByKey
    );

    if (rows.length > 0) {
      rows.forEach((row) => {
        // `actionable` is left out: the form always saves items as actionable.
        aiChecklistOriginalsRef.current.set(row.id, {
          label: row.label,
          frequencyKind: row.frequencyKind,
          ...(row.intervalHours != null
            ? { intervalHours: row.intervalHours }
            : {}),
          ...(row.timesPerDay != null ? { timesPerDay: row.timesPerDay } : {}),
          category: row.category,
          commentRequired: row.commentRequired,
          timeRequired: row.timeRequired
        });
      });
      append(rows);
    }
    closeGenerateChecklist();
    showToast(
      t('checklistGenerator.applied', {
        count: rows.length,
        duplicates: duplicateCount
      }),
      'SUCCESS'
    );
    if (isViewMode && rows.length > 0) {
      showToast(t('checklistGenerator.saveInEditHint'), 'SUCCESS');
    }
  };

  const startEditOtherChecklist = (index: number, label: string) => {
    setEditingOtherChecklistIndex(index);
    setEditOtherChecklistLabel(label);
  };

  const commitEditOtherChecklist = (index: number) => {
    const trimmed = editOtherChecklistLabel.trim();
    const row = getChecklistValues(`otherChecklistItems.${index}`);
    if (trimmed && row) {
      updateOtherChecklist(index, { ...row, label: trimmed });
    }
    setEditingOtherChecklistIndex(null);
    setEditOtherChecklistLabel('');
  };

  const cancelEditOtherChecklist = () => {
    setEditingOtherChecklistIndex(null);
    setEditOtherChecklistLabel('');
  };

  const appendOtherChecklistItem = (label: string) => {
    const t = label.trim();
    if (!t) return;
    if (
      otherChecklistFields.some(
        (f) => carePlanLabelKey(f.label) === carePlanLabelKey(t)
      )
    ) {
      return;
    }
    appendOtherChecklist({
      id: crypto.randomUUID(),
      label: t,
      actionable: true,
      frequencyKind: 'ONCE_PER_SHIFT',
      commentRequired: false,
      timeRequired: false,
      commentHelpText: null,
      timeHelpText: null,
      category: CLIENT_OTHER_CHECKLIST_CATEGORY,
      categoryColor: CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR,
      frequency: ''
    });
    setOtherChecklistDraft('');
  };

  const isSavePending =
    isCreatePending ||
    isUpdatePending ||
    isUploadPending ||
    isDeleteFilePending ||
    isSavingReminderAssignments ||
    isZipChecking;

  const showFormSkeleton =
    isEditMode && (isClientLoading || isReminderAssignmentsLoading);

  const hasUnsavedChanges = useMemo(() => {
    if (stagedFiles.length > 0) return true;
    if (profileImageFile) return true;
    if (profileImageAction === 'remove') return true;
    if (
      JSON.stringify([...tagIds].sort()) !==
      JSON.stringify([...originalTagIds].sort())
    ) {
      return true;
    }
    if (isEditMode) {
      const persistedReminders = persistedReminderAssignments.map(
        (assignment) => ({
          reminderId: assignment.reminderId,
          beginningOfShift: assignment.beginningOfShift,
          endOfShift: assignment.endOfShift,
          intervalHours: assignment.intervalHours ?? null
        })
      );
      if (
        JSON.stringify(reminderAssignments) !==
        JSON.stringify(persistedReminders)
      ) {
        return true;
      }
    } else if (reminderAssignments.length > 0) {
      return true;
    }
    return isDirty;
  }, [
    stagedFiles.length,
    profileImageFile,
    profileImageAction,
    tagIds,
    originalTagIds,
    isEditMode,
    persistedReminderAssignments,
    reminderAssignments,
    isDirty
  ]);

  const isClientSaveDisabled =
    showFormSkeleton || isSavePending || !hasUnsavedChanges;

  /** On the Checklist tab the footer Save stores the checklist (PUT checklist-items). */
  const isChecklistTabSave =
    isEditMode &&
    Boolean(clientId) &&
    activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.checklist;
  const isChecklistSaveDisabled =
    isChecklistLoading || isChecklistSaving || !isChecklistDirty;

  // Leaving with unsaved checklist edits warns like unsaved client fields.
  useReportFormDirty(
    'client-form',
    hasUnsavedChanges || (isEditMode && !isViewMode && isChecklistDirty)
  );

  const showPersistedFilesList = Boolean(effectiveClientId);
  const selectedUploadCategory = useMemo(
    () =>
      activeClientFileTypes.find((type) => type.id === selectedCategoryId) ??
      null,
    [activeClientFileTypes, selectedCategoryId]
  );
  const isCarePlanUploadCategory =
    selectedUploadCategory?.name.trim().toLowerCase() === 'care plan';
  const isCarePlanFormInputMode =
    isCarePlanUploadCategory && carePlanInputMode === 'form';
  const isCarePlanDocumentInputMode =
    isCarePlanUploadCategory && carePlanInputMode === 'document';
  const showFileUploadFields =
    Boolean(selectedCategoryId) &&
    (!isCarePlanUploadCategory || isCarePlanDocumentInputMode);
  const carePlanInputModeOptions = useMemo(
    () => [
      {
        label: t('form.carePlanInputForm'),
        value: 'form' as const
      },
      {
        label: t('form.carePlanInputDocument'),
        value: 'document' as const
      }
    ],
    [t]
  );
  const hasAvailableCarePlanTemplates = availableCarePlanTemplates.length > 0;
  const selectedCarePlanSchema =
    selectedCarePlanSubmission?.templateVersion?.schema ??
    selectedCarePlanTemplateDetail?.latestPublishedVersion?.schema;

  const primaryFormTabs = useMemo(
    () => [
      {
        id: CLIENT_FORM_PRIMARY_TABS.information,
        label: t('formTabs.information')
      },
      { id: CLIENT_FORM_PRIMARY_TABS.hours, label: t('formTabs.hours') },
      {
        id: CLIENT_FORM_PRIMARY_TABS.checklist,
        label: t('formTabs.checklists')
      },
      {
        id: CLIENT_FORM_PRIMARY_TABS.documents,
        label: t('formTabs.documents')
      }
    ],
    [t]
  );

  const documentsNestedTabs = useMemo(
    () => [
      {
        id: CLIENT_FORM_DOCUMENTS_SUB_TABS.files,
        label: t('formTabs.clientFiles')
      },
      {
        id: CLIENT_FORM_DOCUMENTS_SUB_TABS.careSupports,
        label: t('formTabs.careSupports')
      }
    ],
    [t]
  );

  const saveFooter = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <p className="flex items-center gap-2 text-xs text-muted-foreground sm:max-w-md">
        <Icon name="info" className="icon-wrapper size-4 shrink-0" />
        {t('formFooterHint')}
      </p>
      <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:items-center">
        <Button
          variant="outline"
          title={t('common:buttons.cancel')}
          onClick={onClose}
          className="rounded-10px font-semibold! px-6 w-full sm:w-auto"
          parentClassName="w-full min-w-0 sm:w-auto"
        />
        <Button
          variant="filled"
          title={t('common:buttons.save')}
          isLoading={isChecklistTabSave ? isChecklistSaving : isSavePending}
          isDisabled={
            isChecklistTabSave ? isChecklistSaveDisabled : isClientSaveDisabled
          }
          onClick={
            isChecklistTabSave
              ? () => {
                  void saveChecklist();
                }
              : handleSubmit(onSubmit, (formErrors) => {
                  const findMessage = (value: unknown): string | undefined => {
                    if (!value || typeof value !== 'object') return undefined;
                    const record = value as Record<string, unknown>;
                    if (typeof record.message === 'string' && record.message) {
                      return record.message;
                    }
                    for (const nested of Object.values(record)) {
                      const found = findMessage(nested);
                      if (found) return found;
                    }
                    return undefined;
                  };
                  showToast(
                    findMessage(formErrors) ||
                      'Please fix the highlighted form fields before saving.',
                    'ERROR'
                  );
                })
          }
          className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
          parentClassName="w-full min-w-0 sm:w-auto"
        />
      </div>
    </div>
  );

  const viewFooter = (
    <div
      className={clsx(
        'flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4',
        CLIENT_FORM_VIEW_ALLOW
      )}
    >
      <p className="inline-flex items-start gap-2 text-xs sm:text-sm text-muted-foreground max-w-xl">
        <Icon name="info" className="icon-wrapper w-4 h-4 shrink-0 mt-0.5" />
        {t('detail.viewOnlyFooter')}
      </p>
      <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <Button
          variant="filled"
          title={t('common:buttons.close')}
          onClick={onClose}
          className="rounded-10px font-semibold! px-8 w-full sm:min-w-[120px] sm:w-auto"
          parentClassName="w-full min-w-0 sm:w-auto"
        />
      </div>
    </div>
  );

  return (
    <>
      <ClientFormFullscreenShell
        isOpen={isOpen}
        onClose={onClose}
        title={
          isViewMode
            ? t('viewClient')
            : isEditMode
              ? t('editClient')
              : t('addClient')
        }
        primaryTabs={primaryFormTabs}
        activePrimaryTab={activePrimaryTab}
        onPrimaryTabChange={(id) =>
          setActivePrimaryTab(id as ClientFormPrimaryTabId)
        }
        nestedTabs={
          activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.documents
            ? documentsNestedTabs
            : undefined
        }
        activeNestedTab={
          activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.documents
            ? documentsSubTab
            : undefined
        }
        onNestedTabChange={(id) =>
          setDocumentsSubTab(id as ClientFormDocumentsSubTabId)
        }
        headerActions={
          <>
            {isViewMode && showViewEditButton && clientId ? (
              <Button
                variant="outline"
                title={t('common:buttons.edit')}
                onClick={() =>
                  navigate(
                    ROUTES.ADMIN_EDIT_CLIENT.navigatePath?.(clientId) ??
                      ROUTES.ADMIN_CLIENT_MANAGEMENT.path
                  )
                }
                className="rounded-lg! py-2! px-4! text-sm font-semibold! border-primary! text-primary! bg-card hover:bg-primary/10"
                parentClassName="shrink-0"
              />
            ) : null}
            {isViewMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
                <Icon name="lock" className="icon-wrapper w-3.5 h-3.5" />
                {t('detail.viewOnlyBadge')}
              </span>
            ) : null}
            {canAuditExport ? (
              <Button
                title={t('audit.button')}
                variant="danger"
                onClick={() => setIsAuditExportOpen(true)}
                className="rounded-lg! py-2! px-4! text-sm font-semibold!"
                parentClassName="shrink-0"
              />
            ) : null}
          </>
        }
        footer={isViewMode ? viewFooter : saveFooter}
        footerClassName={isViewMode ? CLIENT_FORM_VIEW_ALLOW : undefined}
        contentClassName={clsx(
          showFormSkeleton && 'flex flex-col min-h-[240px]'
        )}
      >
        {showFormSkeleton ? (
          <div className="relative flex-1 min-h-[320px]">
            <SectionLoader className="bg-card/90" />
          </div>
        ) : (
          <div className={clsx(isViewMode && 'client-form-view-mode')}>
            {isViewMode ? (
              <style>{`
                .client-form-view-mode {
                  pointer-events: none;
                  user-select: none;
                }
                .client-form-view-mode .${CLIENT_FORM_VIEW_ALLOW},
                .client-form-view-mode .${CLIENT_FORM_VIEW_ALLOW} * {
                  pointer-events: auto;
                  user-select: auto;
                }
              `}</style>
            ) : null}
            <form
              className="flex flex-col gap-6 pb-2"
              onSubmit={(e) => e.preventDefault()}
            >
              {activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.information && (
                <>
                  {documentPrefill && !isEditMode ? (
                    <div
                      role="status"
                      data-testid="client-document-prefill-banner"
                      className="rounded-lg border border-amber-400/60 bg-amber-500/5 px-4 py-3 text-sm"
                    >
                      <p className="font-medium text-foreground">
                        {t('fromDocument.bannerTitle', {
                          fileName: documentPrefill.fileName
                        })}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {t('fromDocument.bannerDescription')}
                      </p>
                      {flaggedPrefillLabels.length > 0 ? (
                        <p className="mt-1 text-amber-700 dark:text-amber-400">
                          {t('fromDocument.bannerFlagged', {
                            fields: flaggedPrefillLabels.join(', ')
                          })}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:gap-6">
                    <div className="flex flex-col gap-8 min-w-0">
                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.responsibleParty')}
                        />
                        <ClientFormCareSettingTile
                          title={t('form.responsibleParty')}
                          description={t('form.responsiblePartyHint')}
                          checked={hasResponsibleParty}
                          onChange={(checked) => {
                            setValue('hasResponsibleParty', checked, {
                              shouldDirty: true,
                              shouldValidate: true
                            });
                            if (!checked) {
                              setValue('responsiblePartyIds', [], {
                                shouldDirty: true,
                                shouldValidate: true
                              });
                              setValue('accessToSensitiveInformation', false, {
                                shouldDirty: true,
                                shouldValidate: true
                              });
                            }
                          }}
                        />
                        {hasResponsibleParty ? (
                          <>
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                              <div className="min-w-0 flex-1">
                                <Controller
                                  name="responsiblePartyIds"
                                  control={control}
                                  render={({ field: { onChange, value } }) => (
                                    <Select
                                      label={t('form.responsibleParty')}
                                      placeholder={t(
                                        'form.selectResponsibleParties'
                                      )}
                                      options={responsiblePartyOptions}
                                      error={
                                        errors.responsiblePartyIds?.message as
                                          | string
                                          | undefined
                                      }
                                      value={responsiblePartyOptions.filter(
                                        (opt) =>
                                          (
                                            value as string[] | undefined
                                          )?.includes(opt.value)
                                      )}
                                      onChange={(val) =>
                                        onChange(
                                          (
                                            val as OptionTypeGlobal[] | null
                                          )?.map((c) => String(c.value)) ?? []
                                        )
                                      }
                                      portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                      isMulti
                                    />
                                  )}
                                />
                              </div>
                              <Button
                                variant="outline"
                                title={t('form.createResponsibleParty')}
                                onClick={handleCreateResponsibleParty}
                                className="rounded-10px font-semibold! px-4 w-full sm:w-auto shrink-0"
                                parentClassName="w-full sm:w-auto"
                              />
                            </div>
                            <Controller
                              name="accessToSensitiveInformation"
                              control={control}
                              render={({ field }) => (
                                <Select
                                  label={t('form.accessToSensitiveInformation')}
                                  options={sensitiveInfoOptions}
                                  value={
                                    sensitiveInfoOptions.find(
                                      (opt) =>
                                        opt.value ===
                                        (field.value ? 'yes' : 'no')
                                    ) ?? sensitiveInfoOptions[1]
                                  }
                                  onChange={(val) => {
                                    const v = (val as OptionTypeGlobal | null)
                                      ?.value;
                                    field.onChange(v === 'yes');
                                  }}
                                  portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                />
                              )}
                            />
                          </>
                        ) : null}
                      </section>
                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.personalInformation')}
                        />
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <ClientPrefillFieldHighlight
                            status={prefillStatus('firstName')}
                          >
                            <InputField
                              name="firstName"
                              isRequired
                              register={register}
                              type="text"
                              label={t('form.firstName')}
                              placeholder={t('form.firstNamePlaceholder')}
                              error={errors.firstName?.message}
                            />
                          </ClientPrefillFieldHighlight>
                          <ClientPrefillFieldHighlight
                            status={prefillStatus('lastName')}
                          >
                            <InputField
                              name="lastName"
                              isRequired
                              register={register}
                              type="text"
                              label={t('form.lastName')}
                              placeholder={t('form.lastNamePlaceholder')}
                              error={errors.lastName?.message}
                            />
                          </ClientPrefillFieldHighlight>
                        </div>
                        <ClientPrefillFieldHighlight
                          status={prefillStatus('phone')}
                        >
                          <Controller
                            name="phone"
                            control={control}
                            render={({ field }) => (
                              <InputField
                                name="phone"
                                isRequired
                                type="text"
                                label={t('form.phone')}
                                placeholder={t('form.phonePlaceholder')}
                                value={field.value ?? ''}
                                error={errors.phone?.message}
                                onChange={(e) =>
                                  field.onChange(
                                    formatPhoneInput(e.target.value)
                                  )
                                }
                                onBlur={field.onBlur}
                              />
                            )}
                          />
                        </ClientPrefillFieldHighlight>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <ClientPrefillFieldHighlight
                            status={prefillStatus('primaryContactName')}
                          >
                            <InputField
                              name="primaryContactName"
                              register={register}
                              type="text"
                              label={t('form.primaryContactName')}
                              placeholder={t(
                                'form.primaryContactNamePlaceholder'
                              )}
                              error={errors.primaryContactName?.message}
                            />
                          </ClientPrefillFieldHighlight>
                          <ClientPrefillFieldHighlight
                            status={prefillStatus('primaryContactPhone')}
                          >
                            <Controller
                              name="primaryContactPhone"
                              control={control}
                              render={({ field }) => (
                                <InputField
                                  name="primaryContactPhone"
                                  type="text"
                                  label={t('form.primaryContactPhone')}
                                  placeholder={t(
                                    'form.primaryContactPhonePlaceholder'
                                  )}
                                  value={field.value ?? ''}
                                  error={errors.primaryContactPhone?.message}
                                  onChange={(e) =>
                                    field.onChange(
                                      formatPhoneInput(e.target.value)
                                    )
                                  }
                                  onBlur={field.onBlur}
                                />
                              )}
                            />
                          </ClientPrefillFieldHighlight>
                        </div>
                        {effectiveClientId ? (
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-muted-foreground text-sm font-medium leading-5">
                                {t('form.lastClientRelationsCall')}
                              </label>
                              {canViewContactNotes ? (
                                <button
                                  type="button"
                                  className={clsx(
                                    'text-sm font-medium text-primary hover:underline shrink-0',
                                    CLIENT_FORM_VIEW_ALLOW
                                  )}
                                  onClick={() => setContactNotesOpen(true)}
                                >
                                  {t('form.viewContactNotes')}
                                </button>
                              ) : null}
                            </div>
                            <p className="text-sm text-foreground">
                              {lastClientRelationsCallAt
                                ? formatDateTime12Hour(
                                    lastClientRelationsCallAt
                                  )
                                : t('form.noClientRelationsCall')}
                            </p>
                          </div>
                        ) : null}
                      </section>

                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.address')}
                        />
                        <ClientPrefillFieldHighlight
                          status={prefillStatus('address')}
                        >
                          <AddressAutocompleteInput
                            name="address"
                            isRequired
                            value={watch('address') ?? ''}
                            onChange={(next) =>
                              setValue('address', next, {
                                shouldValidate: true,
                                shouldDirty: true
                              })
                            }
                            onSelectSuggestion={applySuggestedAddress}
                            onBlur={() => {
                              const pin = getValues('pincode')
                                ?.replace(/\D/g, '')
                                .slice(0, 5);
                              if (pin?.length === 5) {
                                void fetchCityStateFromZip(pin);
                              }
                            }}
                            label={t('form.address')}
                            placeholder={t('form.addressPlaceholder')}
                            error={errors.address?.message}
                          />
                        </ClientPrefillFieldHighlight>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <ClientPrefillFieldHighlight
                            status={
                              prefillStatus('buildingNumber') === 'low'
                                ? 'low'
                                : null
                            }
                          >
                            <InputField
                              name="buildingNumber"
                              register={register}
                              type="text"
                              label={t('form.buildingNumber')}
                              placeholder={t('form.buildingNumberPlaceholder')}
                              error={errors.buildingNumber?.message}
                            />
                          </ClientPrefillFieldHighlight>
                          <ClientPrefillFieldHighlight
                            status={
                              prefillStatus('apartmentNumber') === 'low'
                                ? 'low'
                                : null
                            }
                          >
                            <InputField
                              name="apartmentNumber"
                              register={register}
                              type="text"
                              label={t('form.apartmentNumber')}
                              placeholder={t('form.apartmentNumberPlaceholder')}
                              error={errors.apartmentNumber?.message}
                            />
                          </ClientPrefillFieldHighlight>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <InputField
                            name="pincode"
                            isRequired
                            register={register}
                            type="text"
                            label={t('form.pinCode')}
                            placeholder={t('form.pinCodePlaceholder')}
                            error={errors.pincode?.message}
                            onChange={(e: ChangeEvent<HTMLInputElement>) => {
                              const clean = e.target.value
                                .replace(/\D/g, '')
                                .slice(0, 5);
                              e.target.value = clean;
                              setValue('pincode', clean, {
                                shouldValidate: true
                              });
                              if (clean.length === 5) {
                                void fetchCityStateFromZip(clean);
                              }
                            }}
                          />
                          <Controller
                            name="city"
                            control={control}
                            render={({ field }) => (
                              <LocationCitySelectField
                                stateId={matchedClientState?.id}
                                value={field.value ?? ''}
                                onChange={(next) => {
                                  field.onChange(next);
                                  clearErrors('city');
                                }}
                                onBlur={field.onBlur}
                                label={t('form.city')}
                                isRequired
                                error={errors.city?.message}
                                portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                              />
                            )}
                          />
                          <StateCountyFields
                            control={control}
                            setValue={setValue}
                            stateName="state"
                            countyName="county"
                            cityName="city"
                            stateRequired
                            countyRequired
                            stateError={errors.state?.message}
                            countyError={errors.county?.message}
                            portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                            syncLocationCountyRequired
                          />
                          <Select
                            label={t('form.country')}
                            placeholder={t('form.countryPlaceholder')}
                            isRequired
                            options={countryOptions}
                            value={
                              countryOptions.find(
                                (o) => o.value === getValues('country')
                              ) ?? countryOptions[0]
                            }
                            onChange={(val) => {
                              const v = (val as OptionTypeGlobal | null)?.value;
                              setValue('country', v ?? 'US', {
                                shouldValidate: true
                              });
                            }}
                            error={errors.country?.message}
                          />
                          <ClientPrefillFieldHighlight
                            status={
                              prefillStatus('school') === 'low' ? 'low' : null
                            }
                            note={
                              unmatchedPrefillSchool
                                ? t('fromDocument.highlight.extractedValue', {
                                    value: unmatchedPrefillSchool
                                  })
                                : undefined
                            }
                          >
                            <Controller
                              name="school"
                              control={control}
                              render={({ field }) => (
                                <Select
                                  label={t('form.school')}
                                  placeholder={t('form.schoolPlaceholder')}
                                  isClearable
                                  options={schoolOptions}
                                  value={
                                    schoolOptions.find(
                                      (option) => option.value === field.value
                                    ) ?? null
                                  }
                                  onChange={(val) => {
                                    const next = (
                                      val as OptionTypeGlobal | null
                                    )?.value;
                                    field.onChange(next ?? '');
                                    setUnmatchedPrefillSchool(null);
                                  }}
                                  error={errors.school?.message}
                                  portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                />
                              )}
                            />
                          </ClientPrefillFieldHighlight>
                        </div>
                      </section>
                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.safeZones')}
                        />
                        <SafeZonesSection
                          hideTitle
                          readOnly={isViewMode}
                          viewAllowClassName={
                            isViewMode ? CLIENT_FORM_VIEW_ALLOW : undefined
                          }
                          zones={(watch('safeZones') ?? []) as ClientSafeZone[]}
                          onChange={(next) =>
                            setValue('safeZones', next, {
                              shouldDirty: true,
                              shouldValidate: true
                            })
                          }
                          primaryAddress={[
                            watch('address'),
                            watch('city'),
                            watch('state'),
                            watch('pincode')
                          ]
                            .filter((part) => String(part ?? '').trim())
                            .join(', ')}
                        />
                      </section>
                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.clientStatusAndTeam')}
                        />
                        {isViewMode ? (
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-1 min-w-0">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t('form.clientStatus')}
                              </span>
                              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                                <span
                                  className={clsx(
                                    'h-2 w-2 shrink-0 rounded-full',
                                    viewTeamSummary.statusValue === 'ACTIVE'
                                      ? 'bg-green-500'
                                      : viewTeamSummary.statusValue ===
                                          'PROSPECT'
                                        ? 'bg-amber-500'
                                        : 'bg-muted-foreground'
                                  )}
                                  aria-hidden
                                />
                                {viewTeamSummary.statusLabel}
                              </span>
                            </div>
                            <UserDetailField
                              label={t('form.assignCareCoordinator')}
                              value={viewTeamSummary.ccLabel}
                              muted={
                                viewTeamSummary.ccLabel ===
                                t('form.notAssigned')
                              }
                            />
                            <div className="flex flex-col gap-1 min-w-0 sm:col-span-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t('form.assignDsp')}
                              </span>
                              {viewTeamSummary.dspLabels.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {viewTeamSummary.dspLabels.map((label) => (
                                    <span
                                      key={label}
                                      className="inline-flex rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground"
                                    >
                                      {label}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-sm font-medium text-muted-foreground">
                                  {t('form.notAssigned')}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-col gap-1 min-w-0 sm:col-span-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t('form.notes')}
                              </span>
                              <span
                                className={clsx(
                                  'text-sm break-words',
                                  viewTeamSummary.notes
                                    ? 'font-semibold text-foreground'
                                    : 'font-medium text-muted-foreground'
                                )}
                              >
                                {viewTeamSummary.notes || t('form.notAssigned')}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <Controller
                              name="status"
                              control={control}
                              render={({ field }) => (
                                <Select
                                  label={t('form.clientStatus')}
                                  placeholder={t('form.selectStatus')}
                                  options={clientStatusOptions}
                                  value={
                                    clientStatusOptions.find(
                                      (o) => o.value === field.value
                                    ) ?? null
                                  }
                                  onChange={(val) => {
                                    const v = (val as OptionTypeGlobal | null)
                                      ?.value;
                                    field.onChange(v ?? '');
                                  }}
                                  error={errors.status?.message}
                                  portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                  isClearable
                                />
                              )}
                            />
                            <ClientPrefillFieldHighlight
                              status={
                                prefillStatus('notes') === 'low' ? 'low' : null
                              }
                            >
                              <div className="flex flex-col gap-2">
                                <label className="text-muted-foreground text-sm font-medium leading-5">
                                  {t('form.notes')}
                                </label>
                                <textarea
                                  {...register('notes')}
                                  rows={3}
                                  placeholder={t('form.notesPlaceholder')}
                                  className="w-full py-3 px-4 border border-solid border-border rounded-14px text-sm sm:text-base text-muted-foreground bg-card min-h-[88px] placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300 resize-y"
                                />
                                {errors.notes?.message && (
                                  <p className="text-xs text-red-500">
                                    {errors.notes.message}
                                  </p>
                                )}
                              </div>
                            </ClientPrefillFieldHighlight>
                            <Controller
                              name="dspIds"
                              control={control}
                              render={({ field: { onChange, value } }) => (
                                <Select
                                  label={t('form.assignDsp')}
                                  isRequired
                                  placeholder={t('form.selectDsp')}
                                  options={dspOptions}
                                  error={
                                    errors.dspIds?.message as string | undefined
                                  }
                                  value={dspOptions.filter((c) =>
                                    (value as string[] | undefined)?.includes(
                                      c.value
                                    )
                                  )}
                                  onChange={(val) =>
                                    onChange(
                                      (val as OptionTypeGlobal[] | null)?.map(
                                        (c) => String(c.value)
                                      ) ?? []
                                    )
                                  }
                                  portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                  isMulti
                                />
                              )}
                            />
                            <Controller
                              name="careCoordinatorId"
                              control={control}
                              render={({ field }) => (
                                <Select
                                  label={t('form.assignCareCoordinator')}
                                  placeholder={t('form.selectCareCoordinator')}
                                  options={ccOptions}
                                  value={
                                    ccOptions.find(
                                      (o) => o.value === field.value
                                    ) ?? null
                                  }
                                  onChange={(val) => {
                                    const v = (val as OptionTypeGlobal | null)
                                      ?.value;
                                    field.onChange(v ?? '');
                                  }}
                                  error={errors.careCoordinatorId?.message}
                                  portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                  isClearable
                                />
                              )}
                            />
                          </>
                        )}
                      </section>
                      <section className="flex flex-col gap-4">
                        <ClientFormSectionHeading
                          title={t('formSections.careSettings')}
                        />
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <ClientFormCareSettingTile
                            title={t('form.evvException')}
                            description={t('form.evvExceptionHint')}
                            checked={Boolean(watch('evvException'))}
                            onChange={(checked) =>
                              setValue('evvException', checked, {
                                shouldDirty: true,
                                shouldValidate: true
                              })
                            }
                            {...careSettingViewProps}
                          />
                          <ClientFormCareSettingTile
                            title={t('form.mileageAllowed')}
                            description={t('form.mileageAllowedHint')}
                            checked={mileageAllowed}
                            onChange={(checked) =>
                              setValue('mileageAllowed', checked, {
                                shouldDirty: true,
                                shouldValidate: true
                              })
                            }
                            {...careSettingViewProps}
                          />
                          <ClientFormCareSettingTile
                            title={t('form.allowTwoToOneCare')}
                            description={t('form.allowTwoToOneCareHint')}
                            checked={Boolean(
                              watch('allowTwoToOneCare') ||
                              watch('allowThreeToOneCare')
                            )}
                            highlighted={Boolean(
                              watch('allowTwoToOneCare') ||
                              watch('allowThreeToOneCare')
                            )}
                            onChange={(checked) => {
                              setValue('allowTwoToOneCare', checked, {
                                shouldDirty: true,
                                shouldValidate: true
                              });
                              if (!checked) {
                                setValue('allowThreeToOneCare', false, {
                                  shouldDirty: true,
                                  shouldValidate: true
                                });
                              }
                            }}
                            {...careSettingViewProps}
                          />
                          <ClientFormCareSettingTile
                            title={t('form.allowThreeToOneCare')}
                            description={t('form.allowThreeToOneCareHint')}
                            checked={Boolean(watch('allowThreeToOneCare'))}
                            highlighted={Boolean(watch('allowThreeToOneCare'))}
                            onChange={(checked) => {
                              setValue('allowThreeToOneCare', checked, {
                                shouldDirty: true,
                                shouldValidate: true
                              });
                              if (checked) {
                                setValue('allowTwoToOneCare', true, {
                                  shouldDirty: true,
                                  shouldValidate: true
                                });
                              }
                            }}
                            {...careSettingViewProps}
                          />
                          <ClientFormCareSettingTile
                            title={t('form.medicationSupportRequired')}
                            description={t(
                              'form.medicationSupportRequiredHint'
                            )}
                            checked={medicationSupportRequired}
                            disabled={isMedicationSupportToggling}
                            onChange={(checked) =>
                              handleMedicationSupportToggle(checked)
                            }
                            {...careSettingViewProps}
                          >
                            {!isViewMode ? (
                              <MedicationSupportAccessPanel
                                clientId={
                                  effectiveClientId ?? clientId ?? undefined
                                }
                                medicationSupportRequired={
                                  medicationSupportRequired
                                }
                              />
                            ) : null}
                          </ClientFormCareSettingTile>
                        </div>
                        <div
                          className={clsx(
                            'rounded-lg border p-3',
                            dspsLivingWithClient
                              ? 'border-primary/40 bg-primary/5'
                              : 'border-border bg-card'
                          )}
                        >
                          <Controller
                            name="dspsLivingWithClient"
                            control={control}
                            render={({ field }) => (
                              <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="checkbox_icon mt-1 size-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer"
                                  checked={Boolean(field.value)}
                                  onChange={(event) => {
                                    const checked = event.target.checked;
                                    field.onChange(checked);
                                    if (!checked) {
                                      setValue('livingWithDspIds', [], {
                                        shouldDirty: true,
                                        shouldValidate: true
                                      });
                                    }
                                  }}
                                />
                                <span>
                                  <span className="text-sm font-medium text-foreground block">
                                    {t('form.dspsLivingWithClient')}
                                  </span>
                                  <span className="text-xs text-muted-foreground font-normal block mt-1">
                                    {t('form.dspsLivingWithClientHint')}
                                  </span>
                                </span>
                              </label>
                            )}
                          />
                          {dspsLivingWithClient && (
                            <div className="mt-3">
                              {livingWithDspOptions.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                  {t('form.dspsLivingWithClientEmpty')}
                                </p>
                              ) : (
                                <Controller
                                  name="livingWithDspIds"
                                  control={control}
                                  render={({ field: { onChange, value } }) => (
                                    <Select
                                      label={t(
                                        'form.selectDspsLivingWithClient'
                                      )}
                                      isRequired
                                      placeholder={t('form.selectDsp')}
                                      options={livingWithDspOptions}
                                      error={
                                        errors.livingWithDspIds?.message as
                                          | string
                                          | undefined
                                      }
                                      value={livingWithDspOptions.filter(
                                        (option) =>
                                          (
                                            value as string[] | undefined
                                          )?.includes(option.value)
                                      )}
                                      onChange={(val) =>
                                        onChange(
                                          (
                                            val as OptionTypeGlobal[] | null
                                          )?.map((option) =>
                                            String(option.value)
                                          ) ?? []
                                        )
                                      }
                                      portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                      isMulti
                                    />
                                  )}
                                />
                              )}
                            </div>
                          )}
                        </div>
                        {isViewMode ? (
                          <div className="flex flex-col gap-1 min-w-0">
                            <span className="text-xs font-medium text-muted-foreground">
                              {t('form.tagsOptional')}
                            </span>
                            {patientTagLabels.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {patientTagLabels.map((label) => (
                                  <span
                                    key={label}
                                    className="inline-flex rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground"
                                  >
                                    {label}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-sm font-medium text-muted-foreground">
                                {t('form.noTagsAssigned')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <TagMultiSelect
                            roleIds={clientTagRoleIds}
                            value={tagIds}
                            onChange={setTagIds}
                            label={t('form.tagsOptional')}
                          />
                        )}
                      </section>
                    </div>

                    <div className="flex flex-col gap-4 min-w-0">
                      <div className="overflow-hidden rounded-xl border border-border bg-card">
                        <div className="border-b border-primary/15 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-foreground">
                          {t('common:profileImage.title')}
                        </div>
                        <ProfileImageUploadCard
                          suppressTitle
                          readOnly={isViewMode}
                          className="rounded-none! border-0! p-4! shadow-none!"
                          description={t('form.profileUploadDescription')}
                          previewUrl={profileImagePreviewUrl}
                          isLoading={isProfileImageLoading}
                          initials={`${watch('firstName')?.trim().charAt(0) ?? ''}${
                            watch('lastName')?.trim().charAt(0) ?? ''
                          }`.toUpperCase()}
                          onSelect={handleSelectProfileImage}
                          onRemove={handleRemoveProfileImage}
                          showRemove={
                            Boolean(profileImagePreviewUrl) && !isViewMode
                          }
                          footerNote={
                            isViewMode
                              ? undefined
                              : t('form.profileUploadFooter')
                          }
                          removeConfirmDescription={t(
                            'form.profileRemoveConfirm'
                          )}
                          confirmModalClassName="z-[110]"
                        />
                      </div>
                    </div>
                  </div>

                  <section className="flex flex-col gap-4">
                    <ClientFormSectionHeading
                      title={t('formSections.reminders')}
                    />
                    <ClientRemindersSection
                      embedded
                      readOnly={isViewMode}
                      value={reminderAssignments}
                      onChange={setReminderAssignments}
                    />
                  </section>
                </>
              )}

              {activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.checklist && (
                <div className="flex w-full min-w-0 flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <ClientFormSectionHeading
                      title={t('form.carePlanChecklist')}
                    />
                    <p className="text-sm text-muted-foreground">
                      {t('checklistTab.description')}
                    </p>
                  </div>
                  {!clientId ? (
                    <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                      {t('checklistTab.saveClientFirst')}
                    </div>
                  ) : isChecklistLoading ? (
                    <div className="relative min-h-[200px]">
                      <SectionLoader className="bg-card/90" />
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {!isViewMode ? (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              title={t('checklistGenerator.linkChecklistItems')}
                              onClick={() => setIsLinkChecklistOpen(true)}
                              className="rounded-10px! text-xs! px-3! py-1.5! shrink-0"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              title={t('form.carePlanChecklist')}
                              onClick={() => setIsChecklistOpen(true)}
                              className="rounded-10px! text-xs! px-3! py-1.5! shrink-0"
                            />
                          </div>
                          <Button
                            type="button"
                            variant="filled"
                            isIconFirst
                            icon={
                              <Icon
                                name="aiassist"
                                className="icon-wrapper h-4 w-4"
                              />
                            }
                            title={t('checklistGenerator.openButton')}
                            tooltip={
                              effectiveClientId
                                ? t('checklistGenerator.openButtonTooltip')
                                : t('checklistGenerator.saveClientFirst')
                            }
                            isDisabled={!effectiveClientId || !canEditClient}
                            onClick={() => setIsGenerateChecklistOpen(true)}
                            parentClassName="w-full"
                            className="w-full! rounded-10px! text-sm! font-semibold! px-4! py-2.5! gap-2! whitespace-nowrap"
                          />
                        </div>
                      ) : null}
                      <div className="overflow-hidden rounded-lg border border-border bg-card">
                        {fields.length === 0 ? (
                          <p className="px-3 py-4 text-sm text-muted-foreground">
                            {isViewMode
                              ? t('form.noCarePlanItemsView')
                              : t('form.noCarePlanItems')}
                          </p>
                        ) : (
                          <CarePlanSelectedItemsList
                            items={fields}
                            editingIndex={editingCarePlanIndex}
                            editLabel={editCarePlanLabel}
                            onEditLabelChange={setEditCarePlanLabel}
                            onStartEdit={startEditCarePlan}
                            onCommitEdit={commitEditCarePlan}
                            onCancelEdit={cancelEditCarePlan}
                            onRemove={remove}
                            onUpdate={update}
                            parseLabel={parseCarePlanLabelText}
                            portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                            onViewDocumentLink={setViewLinkedChecklistItem}
                          />
                        )}
                      </div>
                      {!isViewMode ? (
                        <Button
                          type="button"
                          variant="outline"
                          title={t('form.addCarePlanItems')}
                          icon={
                            <Icon
                              name="plus"
                              className="icon-wrapper h-4 w-4 text-primary"
                            />
                          }
                          isIconFirst
                          onClick={() => setIsCarePlanItemPickerOpen(true)}
                          className="rounded-14px! w-full gap-1.5! justify-center"
                        />
                      ) : null}

                      <div className="mt-2 flex flex-col gap-2 border-t border-border pt-4">
                        <div>
                          <h4 className="text-sm font-semibold text-foreground">
                            {t('form.otherChecklistTitle')}
                          </h4>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {t('form.otherChecklistDescription')}
                          </p>
                        </div>
                        <div className="rounded-lg border border-border overflow-hidden bg-card">
                          {otherChecklistFields.length === 0 ? (
                            <p className="px-3 py-4 text-sm text-muted-foreground">
                              {t('form.noOtherChecklistItems')}
                            </p>
                          ) : (
                            <ul className="divide-y divide-border">
                              {otherChecklistFields.map((field, index) => (
                                <li
                                  key={field._key}
                                  className="flex flex-col gap-2 bg-card px-3 py-3"
                                >
                                  <div className="flex items-center gap-2">
                                    {editingOtherChecklistIndex === index ? (
                                      <input
                                        autoFocus
                                        className="min-w-0 flex-1 rounded-14px border border-primary bg-card px-3 py-2.5 text-sm text-foreground shadow-[0_0_0_1px_var(--primary)] outline-none focus:outline-none"
                                        value={editOtherChecklistLabel}
                                        onChange={(e) =>
                                          setEditOtherChecklistLabel(
                                            e.target.value
                                          )
                                        }
                                        onBlur={() =>
                                          commitEditOtherChecklist(index)
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            commitEditOtherChecklist(index);
                                          }
                                          if (e.key === 'Escape') {
                                            e.preventDefault();
                                            cancelEditOtherChecklist();
                                          }
                                        }}
                                      />
                                    ) : (
                                      <span className="flex-1 min-w-0 text-sm text-foreground truncate">
                                        {parseCarePlanLabelText(field.label)}
                                      </span>
                                    )}
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      {editingOtherChecklistIndex === index ? (
                                        <>
                                          <Button
                                            type="button"
                                            variant="none"
                                            className="p-1.5! min-w-0"
                                            onMouseDown={(e) =>
                                              e.preventDefault()
                                            }
                                            onClick={() =>
                                              commitEditOtherChecklist(index)
                                            }
                                            icon={
                                              <Icon
                                                name="validcheck"
                                                className="icon-wrapper h-4 w-4 text-greendark"
                                              />
                                            }
                                            aria-label={t(
                                              'form.saveCarePlanItem'
                                            )}
                                          />
                                          <Button
                                            type="button"
                                            variant="none"
                                            className="p-1.5! min-w-0"
                                            onMouseDown={(e) =>
                                              e.preventDefault()
                                            }
                                            onClick={cancelEditOtherChecklist}
                                            icon={
                                              <Icon
                                                name="close"
                                                className="icon-wrapper h-4 w-4 text-muted-foreground"
                                              />
                                            }
                                            aria-label={t(
                                              'form.cancelEditCarePlanItem'
                                            )}
                                          />
                                        </>
                                      ) : (
                                        <>
                                          <Button
                                            type="button"
                                            variant="none"
                                            className="p-1.5! min-w-0"
                                            onMouseDown={(e) =>
                                              e.preventDefault()
                                            }
                                            onClick={() =>
                                              startEditOtherChecklist(
                                                index,
                                                parseCarePlanLabelText(
                                                  field.label
                                                )
                                              )
                                            }
                                            icon={
                                              <Icon
                                                name="edit"
                                                className="icon-wrapper h-4 w-4 text-primary"
                                              />
                                            }
                                            aria-label={`Edit ${field.label}`}
                                          />
                                          <Button
                                            type="button"
                                            variant="none"
                                            className="p-1.5! min-w-0"
                                            onMouseDown={(e) =>
                                              e.preventDefault()
                                            }
                                            onClick={() =>
                                              removeOtherChecklist(index)
                                            }
                                            icon={
                                              <Icon
                                                name="delete"
                                                className="icon-wrapper h-4 w-4 text-red"
                                              />
                                            }
                                            aria-label={`Remove ${field.label}`}
                                          />
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  <div className="rounded-lg border border-border/80 bg-muted/15 p-2.5">
                                    <CarePlanFrequencyEditor
                                      row={
                                        {
                                          ...field,
                                          actionable: true,
                                          category:
                                            CLIENT_OTHER_CHECKLIST_CATEGORY,
                                          categoryColor:
                                            CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR
                                        } as CarePlanItemFormRow
                                      }
                                      onChange={(row) =>
                                        updateOtherChecklist(index, {
                                          ...row,
                                          category:
                                            CLIENT_OTHER_CHECKLIST_CATEGORY,
                                          categoryColor:
                                            CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR,
                                          frequency: row.frequency ?? ''
                                        } as NonNullable<
                                          CreateClientSchemaType['otherChecklistItems']
                                        >[number])
                                      }
                                      portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                                      hideCategory
                                      fixedCategory={
                                        CLIENT_OTHER_CHECKLIST_CATEGORY
                                      }
                                      fixedCategoryColor={
                                        CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR
                                      }
                                    />
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        {!isViewMode ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              className="min-w-0 flex-1 rounded-8px border border-border bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-1 focus:outline-primary"
                              placeholder={t('form.otherChecklistPlaceholder')}
                              value={otherChecklistDraft}
                              onChange={(e) =>
                                setOtherChecklistDraft(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  appendOtherChecklistItem(otherChecklistDraft);
                                }
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              title={t('form.addOtherChecklistItem')}
                              onClick={() =>
                                appendOtherChecklistItem(otherChecklistDraft)
                              }
                              className="rounded-10px! shrink-0 text-xs! px-3! py-2!"
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.hours && (
                <div className="flex w-full min-w-0 flex-col gap-8">
                  <section className="flex flex-col gap-4">
                    <ClientFormSectionHeading
                      title={t('formSections.hourBalances')}
                    />
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-muted-foreground text-sm font-medium leading-5">
                            {t('form.rgAllocatedBalance')}
                          </label>
                          {effectiveClientId && canViewHoursHistory && (
                            <button
                              type="button"
                              className={clsx(
                                'text-sm font-medium text-primary hover:underline shrink-0',
                                isViewMode && CLIENT_FORM_VIEW_ALLOW
                              )}
                              onClick={() => setHoursLogOpen(true)}
                            >
                              {t('form.viewLog')}
                            </button>
                          )}
                        </div>
                        <InputField
                          name="availableHours"
                          register={register}
                          type="number"
                          placeholder={t('form.availableHoursPlaceholder')}
                          error={errors.availableHours?.message}
                          isDisabled={!canSetHoursFields || isViewMode}
                        />
                        <span className="text-xs text-muted-foreground leading-4">
                          {t('form.availableHoursHint')}
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <ClientPrefillFieldHighlight
                          status={
                            canSetHoursFields &&
                            prefillStatus('monthlyHoursAllocation') === 'low'
                              ? 'low'
                              : null
                          }
                        >
                          <InputField
                            name="monthlyHoursAllocation"
                            register={register}
                            type="number"
                            label={t('form.totalAllocatedHours')}
                            placeholder={t(
                              'form.totalAllocatedHoursPlaceholder'
                            )}
                            error={errors.monthlyHoursAllocation?.message}
                            isDisabled={!canSetHoursFields || isViewMode}
                          />
                        </ClientPrefillFieldHighlight>
                        <span className="text-xs text-muted-foreground leading-4">
                          {t('form.totalAllocatedHoursHint')}
                        </span>
                      </div>
                    </div>
                  </section>
                  {effectiveClientId && (
                    <ClientHoursHistoryModal
                      isOpen={hoursLogOpen}
                      onClose={() => setHoursLogOpen(false)}
                      clientId={effectiveClientId}
                      clientName={combineName({
                        names: [watch('firstName'), watch('lastName')]
                      })}
                      month={undefined}
                    />
                  )}
                  {effectiveClientId && (
                    <section className="flex flex-col gap-4">
                      <ClientFormSectionHeading
                        title={t('formSections.perPoolAllocations')}
                      />
                      <PoolAllocationsSection
                        clientId={effectiveClientId}
                        disabled={!canSetHoursFields || isViewMode}
                        hideTitle
                      />
                    </section>
                  )}
                  {mileageAllowed ? (
                    <>
                      <div className="flex flex-col gap-2">
                        <InputField
                          name="availableMiles"
                          register={register}
                          type="number"
                          label={t('form.availableMiles')}
                          placeholder={t('form.availableMilesPlaceholder')}
                          error={errors.availableMiles?.message}
                          isDisabled={!canSetHoursFields || isViewMode}
                        />
                        <span className="text-xs text-muted-foreground leading-4">
                          {t('form.availableMilesHint')}
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <InputField
                          name="monthlyMilesAllocation"
                          register={register}
                          type="number"
                          label={t('form.monthlyMiles')}
                          placeholder={t('form.monthlyMilesPlaceholder')}
                          error={errors.monthlyMilesAllocation?.message}
                          isDisabled={!canSetHoursFields || isViewMode}
                        />
                        <span className="text-xs text-muted-foreground leading-4">
                          {t('form.monthlyMilesHint')}
                        </span>
                      </div>
                    </>
                  ) : null}
                  <section className="flex max-w-xl flex-col gap-4">
                    <ClientFormSectionHeading
                      title={t('formSections.dateOfService')}
                    />
                    <Controller
                      name="dateOfService"
                      control={control}
                      render={({ field }) => (
                        <CustomDatePicker
                          label={t('form.dateOfService')}
                          selected={parseClientFormDate(field.value)}
                          onChange={(date) => {
                            if (!date) {
                              field.onChange(null);
                              return;
                            }
                            field.onChange(formatClientFormDate(date));
                          }}
                          placeholderText={t('form.datePlaceholder')}
                          dateFormat="MM/dd/yyyy"
                          error={errors.dateOfService?.message}
                          disabled={!canSetHoursFields || isViewMode}
                          isClearable={canSetHoursFields && !isViewMode}
                          showIcon
                          preferOpenBelow
                          scrollIntoViewOnOpen
                          portalRootId={CLIENT_FORM_PORTAL_ROOT_ID}
                        />
                      )}
                    />
                    <span className="text-xs text-muted-foreground leading-4">
                      {t('form.dateOfServiceHint')}
                    </span>
                  </section>
                  {effectiveClientId &&
                    (canViewHoursHistory ||
                      (canAddHours && !isViewMode) ||
                      (canRemoveHours && !isViewMode)) && (
                      <section
                        className={clsx(
                          'flex flex-col gap-4',
                          isViewMode && CLIENT_FORM_VIEW_ALLOW
                        )}
                      >
                        <ClientFormSectionHeading
                          title={t('formSections.availableHoursManagement')}
                        />
                        <ClientAvailableHoursSection
                          embedded
                          clientId={effectiveClientId}
                          clientName={combineName({
                            names: [watch('firstName'), watch('lastName')]
                          })}
                          currentBalance={getValues('availableHours')}
                          canViewHistory={canViewHoursHistory}
                          canAddHours={canAddHours && !isViewMode}
                          canRemove={canRemoveHours && !isViewMode}
                        />
                      </section>
                    )}
                </div>
              )}

              {activePrimaryTab === CLIENT_FORM_PRIMARY_TABS.documents && (
                <div className="flex flex-col gap-6">
                  <ClientFormSectionHeading
                    title={t('formSections.clientFilesAndCareSupports')}
                  />
                  {documentsSubTab === CLIENT_FORM_DOCUMENTS_SUB_TABS.files && (
                    <div className="space-y-4">
                      {effectiveClientId ? (
                        <ClientEmergencyPlansSection
                          clientId={effectiveClientId}
                        />
                      ) : (
                        <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                          {t('form.saveClientBeforeEmergencyPlan')}
                        </div>
                      )}
                      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <h4 className="text-base font-semibold text-foreground">
                              {t('form.filesCarePlanTitle')}
                            </h4>
                            <p className="text-sm text-muted-foreground mt-1">
                              {t('form.filesCarePlanDescription')}
                            </p>
                            {activeCategoryStatus.length > 0 && (
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                {activeCategoryStatus.map((category) => (
                                  <span
                                    key={category.id}
                                    className={clsx(
                                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
                                      category.isSatisfied
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-red/10 text-red'
                                    )}
                                  >
                                    <Icon
                                      name={
                                        category.isSatisfied
                                          ? 'validcheck'
                                          : 'close'
                                      }
                                      className="icon-wrapper h-3.5 w-3.5"
                                    />
                                    {translateClientFileCategory(
                                      category.name,
                                      t
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <input
                            ref={modalFileInputRef}
                            id="client-form-file-input"
                            type="file"
                            className="sr-only"
                            multiple={!isCarePlanDocumentInputMode}
                            accept={
                              isCarePlanDocumentInputMode
                                ? 'application/pdf,.pdf'
                                : undefined
                            }
                            onChange={handleModalFileInputChange}
                            aria-label={t('form.selectFilesUpload')}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            title={t('form.uploadFilesCarePlan')}
                            isDisabled={isSavePending || showFormSkeleton}
                            onClick={handleUploadClick}
                            icon={
                              <Icon
                                name="upload"
                                className="icon-wrapper w-4 h-4"
                              />
                            }
                            isIconFirst
                            className="rounded-10px shrink-0"
                          />
                        </div>
                      </div>
                      {showPersistedFilesList && (
                        <div
                          className="rounded-lg border border-border bg-muted overflow-hidden"
                          role="region"
                          aria-label={t('form.uploadedFiles')}
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-border bg-card/80 px-3 py-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              {isFilesFetching
                                ? t('form.uploadedFilesUpdating')
                                : t('form.uploadedFiles')}
                            </p>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {uploadedFiles.length}{' '}
                              {uploadedFiles.length === 1 ? 'file' : 'files'}
                            </span>
                          </div>
                          {uploadedFiles.length === 0 && isFilesFetching ? (
                            <div className="relative min-h-[120px] bg-card">
                              <SectionLoader
                                className="bg-card/90"
                                size="h-10 w-10 border-[4px]!"
                              />
                            </div>
                          ) : uploadedFiles.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 border border-dashed border-border rounded-b-lg bg-card text-center">
                              <Icon
                                name="doc"
                                className="icon-wrapper w-10 h-10 text-muted-foreground"
                              />
                              <p className="text-sm text-muted-foreground">
                                {t('form.noFilesAttached')}
                              </p>
                            </div>
                          ) : (
                            <div className="max-h-48 overflow-auto bg-card">
                              <table className="w-full min-w-[760px] table-fixed border-collapse">
                                <thead className="bg-card/90">
                                  <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    <th className="w-[24%] px-3 py-2 text-left">
                                      {t('form.file')}
                                    </th>
                                    <th className="w-[15%] px-3 py-2 text-left">
                                      {t('form.category')}
                                    </th>
                                    <th className="w-[13%] px-3 py-2 text-left">
                                      {t('form.uploadDate')}
                                    </th>
                                    <th className="w-[13%] px-3 py-2 text-left">
                                      {t('form.effectiveDate')}
                                    </th>
                                    <th className="w-[13%] px-3 py-2 text-left">
                                      {t('form.expirationDate')}
                                    </th>
                                    <th className="w-[10%] px-3 py-2 text-left">
                                      {t('form.size')}
                                    </th>
                                    <th className="w-[12%] px-3 py-2 text-right">
                                      {t('columns.actions')}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                  {uploadedFiles.map((row) => {
                                    const uploadDate =
                                      row.uploadDate ?? row.createdAt;
                                    const effectiveDate =
                                      row.effectiveDate ??
                                      row.uploadDate ??
                                      row.createdAt?.slice(0, 10) ??
                                      null;
                                    const expirationDate =
                                      row.expirationDate ?? row.expiresAt;
                                    const daysToExpiration =
                                      expirationDate &&
                                      moment(expirationDate).isValid()
                                        ? moment(expirationDate)
                                            .startOf('day')
                                            .diff(
                                              moment().startOf('day'),
                                              'days'
                                            )
                                        : null;
                                    const isExpired =
                                      daysToExpiration !== null &&
                                      daysToExpiration < 0;
                                    const isExpiringSoon =
                                      daysToExpiration !== null &&
                                      daysToExpiration >= 0 &&
                                      daysToExpiration <= 30;

                                    return (
                                      <tr
                                        key={row.id}
                                        className={clsx(
                                          'text-sm',
                                          isExpired &&
                                            'bg-red-500/15 dark:bg-red-500/20',
                                          !isExpired &&
                                            isExpiringSoon &&
                                            'bg-yellow-400/20 dark:bg-yellow-500/20'
                                        )}
                                      >
                                        <td className="truncate px-3 py-2.5 text-foreground">
                                          {row.originalFilename}
                                        </td>
                                        <td className="truncate px-3 py-2.5 text-muted-foreground">
                                          {(row.clientFileTypeId
                                            ? fileCategoryNameById.get(
                                                row.clientFileTypeId
                                              )
                                            : null) ??
                                            row.documentType ??
                                            t('form.uncategorized')}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                          {uploadDate
                                            ? moment(uploadDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                          {effectiveDate
                                            ? moment(effectiveDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                          {expirationDate
                                            ? moment(expirationDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                          {formatFileSize(row.byteSize)}
                                        </td>
                                        <td className="px-3 py-2.5">
                                          <div
                                            className={clsx(
                                              'flex items-center justify-end gap-1',
                                              CLIENT_FORM_VIEW_ALLOW
                                            )}
                                          >
                                            <Button
                                              type="button"
                                              variant="none"
                                              onClick={() =>
                                                void handleDownloadPersisted(
                                                  row
                                                )
                                              }
                                              isDisabled={isDeleteFilePending}
                                              icon={
                                                <Icon
                                                  name="download"
                                                  className="icon-wrapper w-4 h-4 text-primary"
                                                />
                                              }
                                              className="p-1.5! min-w-0"
                                              aria-label={t(
                                                'form.downloadNamedFile',
                                                {
                                                  filename: row.originalFilename
                                                }
                                              )}
                                            />
                                            {!isViewMode ? (
                                              <Button
                                                type="button"
                                                variant="none"
                                                onClick={() =>
                                                  setFilePendingDelete(row)
                                                }
                                                isDisabled={isDeleteFilePending}
                                                icon={
                                                  <Icon
                                                    name="delete"
                                                    className="icon-wrapper w-4 h-4 text-red"
                                                  />
                                                }
                                                className="p-1.5! min-w-0"
                                                aria-label={t(
                                                  'form.removeNamedFile',
                                                  {
                                                    filename:
                                                      row.originalFilename
                                                  }
                                                )}
                                              />
                                            ) : null}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                      {stagedFiles.length > 0 && (
                        <div
                          ref={stagedFilesListRef}
                          className="rounded-lg border border-border bg-muted overflow-hidden"
                          role="region"
                          aria-label={t('form.filesSelectedUpload')}
                        >
                          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
                            {t('form.selectedFilesCount', {
                              count: stagedFiles.length
                            })}
                          </p>
                          <div className="max-h-48 overflow-auto bg-card">
                            <table className="w-full min-w-[760px] table-fixed border-collapse">
                              <thead className="bg-card/90">
                                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  <th className="w-[24%] px-3 py-2 text-left">
                                    {t('form.file')}
                                  </th>
                                  <th className="w-[15%] px-3 py-2 text-left">
                                    {t('form.category')}
                                  </th>
                                  <th className="w-[13%] px-3 py-2 text-left">
                                    {t('form.uploadDate')}
                                  </th>
                                  <th className="w-[13%] px-3 py-2 text-left">
                                    {t('form.effectiveDate')}
                                  </th>
                                  <th className="w-[13%] px-3 py-2 text-left">
                                    {t('form.expirationDate')}
                                  </th>
                                  <th className="w-[10%] px-3 py-2 text-left">
                                    {t('form.size')}
                                  </th>
                                  <th className="w-[12%] px-3 py-2 text-right">
                                    {t('columns.actions')}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {stagedFiles.map((staged, index) => {
                                  const daysToExpiration = moment(
                                    staged.expirationDate
                                  )
                                    .startOf('day')
                                    .diff(moment().startOf('day'), 'days');
                                  const isExpired = daysToExpiration < 0;
                                  const isExpiringSoon =
                                    daysToExpiration >= 0 &&
                                    daysToExpiration <= 30;

                                  return (
                                    <tr
                                      key={`${staged.file.name}-${staged.file.size}-${staged.file.lastModified}-${index}`}
                                      className={clsx(
                                        'text-sm',
                                        isExpired &&
                                          'bg-red-500/15 dark:bg-red-500/20',
                                        !isExpired &&
                                          isExpiringSoon &&
                                          'bg-yellow-400/20 dark:bg-yellow-500/20'
                                      )}
                                    >
                                      <td className="truncate px-3 py-2.5 text-foreground">
                                        {staged.file.name}
                                      </td>
                                      <td className="truncate px-3 py-2.5 text-muted-foreground">
                                        {staged.categoryName}
                                      </td>
                                      <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                        {moment(staged.uploadDate).format(
                                          'MM/DD/YYYY'
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                        {moment(staged.effectiveDate).format(
                                          'MM/DD/YYYY'
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                        {moment(staged.expirationDate).format(
                                          'MM/DD/YYYY'
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-xs tabular-nums text-muted-foreground">
                                        {formatFileSize(staged.file.size)}
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <div className="flex items-center justify-end">
                                          <Button
                                            type="button"
                                            variant="none"
                                            onClick={() =>
                                              removeStagedFile(index)
                                            }
                                            icon={
                                              <Icon
                                                name="close"
                                                className="icon-wrapper w-4 h-4 text-muted-foreground"
                                              />
                                            }
                                            className="p-1! shrink-0"
                                            aria-label={t(
                                              'form.removeNamedFile',
                                              {
                                                filename: staged.file.name
                                              }
                                            )}
                                          />
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      {stagedFiles.length > 0 && (
                        <p className="text-sm text-muted-foreground">
                          {t('form.filesUploadOnSave')}
                        </p>
                      )}
                      <ClientFormDocumentsDropHint />
                    </div>
                  )}
                  {documentsSubTab ===
                    CLIENT_FORM_DOCUMENTS_SUB_TABS.careSupports && (
                    <div className="space-y-4">
                      {effectiveClientId && (
                        <div className="rounded-lg border border-border bg-muted overflow-hidden">
                          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
                            Active Care Supports
                          </p>
                          {activeCarePlanKind === 'none' ? (
                            <p className="px-3 py-4 text-sm text-muted-foreground bg-card">
                              No care supports submissions yet.
                            </p>
                          ) : activeCarePlanKind === 'document' &&
                            activeCarePlanDocument ? (
                            <ul className="divide-y divide-border bg-card">
                              {(() => {
                                const file = activeCarePlanDocument;
                                const uploadDate =
                                  file.uploadDate ??
                                  file.createdAt ??
                                  file.updatedAt;
                                const effectiveDate =
                                  file.effectiveDate ?? uploadDate;
                                const expirationDate =
                                  file.expirationDate ?? file.expiresAt;
                                const daysToExpiration =
                                  expirationDate &&
                                  moment(expirationDate).isValid()
                                    ? moment(expirationDate)
                                        .startOf('day')
                                        .diff(moment().startOf('day'), 'days')
                                    : null;
                                const isExpired =
                                  daysToExpiration !== null &&
                                  daysToExpiration < 0;
                                const isExpiringSoon =
                                  daysToExpiration !== null &&
                                  daysToExpiration >= 0 &&
                                  daysToExpiration <= 30;
                                return (
                                  <li
                                    className={clsx(
                                      'flex items-center justify-between gap-3 px-3 py-2.5 text-sm',
                                      isExpired &&
                                        'bg-red-500/15 dark:bg-red-500/20',
                                      !isExpired &&
                                        isExpiringSoon &&
                                        'bg-yellow-400/20 dark:bg-yellow-500/20'
                                    )}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="block truncate text-foreground">
                                        {file.originalFilename}
                                      </span>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span className="text-xs text-muted-foreground">
                                          Uploaded document
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                          Upload:{' '}
                                          {uploadDate
                                            ? moment(uploadDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                          Effective:{' '}
                                          {effectiveDate
                                            ? moment(effectiveDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </span>
                                        {expirationDate ? (
                                          <span className="text-xs text-muted-foreground">
                                            Exp:{' '}
                                            {moment(expirationDate).format(
                                              'MM/DD/YYYY'
                                            )}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <Button
                                        type="button"
                                        variant="none"
                                        className="p-1.5! min-w-0"
                                        onClick={() =>
                                          void handleViewCarePlanDocument(file)
                                        }
                                        icon={
                                          <Icon
                                            name="passwordvisible"
                                            className="icon-wrapper h-4 w-4 text-primary"
                                          />
                                        }
                                        aria-label={t('form.viewCarePlan')}
                                      />
                                      <Button
                                        type="button"
                                        variant="none"
                                        className="p-1.5! min-w-0"
                                        onClick={() =>
                                          void handleDownloadPersisted(file)
                                        }
                                        icon={
                                          <Icon
                                            name="download"
                                            className="icon-wrapper h-4 w-4 text-primary"
                                          />
                                        }
                                        aria-label="Download care supports document"
                                      />
                                      <Button
                                        type="button"
                                        variant="none"
                                        className="p-1.5! min-w-0"
                                        isDisabled={isDeleteFilePending}
                                        onClick={() =>
                                          setFilePendingDelete(file)
                                        }
                                        icon={
                                          <Icon
                                            name="delete"
                                            className="icon-wrapper h-4 w-4 text-red"
                                          />
                                        }
                                        aria-label={t('form.deleteCarePlan')}
                                      />
                                    </div>
                                  </li>
                                );
                              })()}
                            </ul>
                          ) : (
                            <ul className="divide-y divide-border bg-card">
                              {(() => {
                                if (!activeCarePlan) return null;
                                const rawCarePlan =
                                  activeCarePlan as FormSubmissionDTO & {
                                    uploadDate?: string | null;
                                    effectiveDate?: string | null;
                                    expirationDate?: string | null;
                                    expiresAt?: string | null;
                                  };
                                const uploadDate =
                                  rawCarePlan.uploadDate ??
                                  rawCarePlan.submittedAt ??
                                  rawCarePlan.createdAt;
                                const effectiveDate =
                                  rawCarePlan.effectiveDate ?? uploadDate;
                                const expirationDate =
                                  rawCarePlan.expirationDate ??
                                  rawCarePlan.expiresAt ??
                                  moment(uploadDate)
                                    .add(1, 'year')
                                    .format('YYYY-MM-DD');
                                const daysToExpiration =
                                  expirationDate &&
                                  moment(expirationDate).isValid()
                                    ? moment(expirationDate)
                                        .startOf('day')
                                        .diff(moment().startOf('day'), 'days')
                                    : null;
                                const isExpired =
                                  daysToExpiration !== null &&
                                  daysToExpiration < 0;
                                const isExpiringSoon =
                                  daysToExpiration !== null &&
                                  daysToExpiration >= 0 &&
                                  daysToExpiration <= 30;

                                return (
                                  <li
                                    className={clsx(
                                      'flex items-center justify-between gap-3 px-3 py-2.5 text-sm',
                                      isExpired &&
                                        'bg-red-500/15 dark:bg-red-500/20',
                                      !isExpired &&
                                        isExpiringSoon &&
                                        'bg-yellow-400/20 dark:bg-yellow-500/20'
                                    )}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="block truncate text-foreground">
                                        {activeCarePlan.template?.name ??
                                          'Care Supports'}
                                      </span>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span className="text-xs text-muted-foreground">
                                          Version: v
                                          {activeCarePlan.templateVersion
                                            ?.version ?? '—'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                          Upload:{' '}
                                          {uploadDate
                                            ? moment(uploadDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                          Effective:{' '}
                                          {effectiveDate
                                            ? moment(effectiveDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                          Exp:{' '}
                                          {expirationDate
                                            ? moment(expirationDate).format(
                                                'MM/DD/YYYY'
                                              )
                                            : '—'}
                                        </span>
                                        {isCarePlanSubmissionOutdated(
                                          activeCarePlan
                                        ) && (
                                          <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 dark:bg-orange-950/50 dark:text-orange-400">
                                            <Icon
                                              name="alerttriangle"
                                              className="icon-wrapper h-3.5 w-3.5 shrink-0"
                                            />
                                            Submit v
                                            {activeCarePlan.template
                                              ?.currentVersion ?? '—'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div
                                      className={clsx(
                                        'flex items-center gap-1 shrink-0',
                                        CLIENT_FORM_VIEW_ALLOW
                                      )}
                                    >
                                      {!isViewMode ? (
                                        <Button
                                          type="button"
                                          variant="none"
                                          className="p-1.5! min-w-0"
                                          onClick={() =>
                                            handleEditCarePlanTemplate(
                                              activeCarePlan
                                            )
                                          }
                                          icon={
                                            <Icon
                                              name="edit"
                                              className="icon-wrapper h-4 w-4 text-primary"
                                            />
                                          }
                                          aria-label={t(
                                            'form.editCarePlanTemplate'
                                          )}
                                        />
                                      ) : null}
                                      {!isViewMode &&
                                      isCarePlanSubmissionOutdated(
                                        activeCarePlan
                                      ) ? (
                                        <Button
                                          type="button"
                                          variant="none"
                                          className="p-1.5! min-w-0"
                                          onClick={() =>
                                            handleResubmitCarePlan(
                                              activeCarePlan
                                            )
                                          }
                                          icon={
                                            <Icon
                                              name="reset"
                                              className="icon-wrapper h-4 w-4 text-orange-600"
                                            />
                                          }
                                          aria-label={`Resubmit care supports v${activeCarePlan.template?.currentVersion ?? ''}`}
                                        />
                                      ) : null}
                                      <Button
                                        type="button"
                                        variant="none"
                                        className="p-1.5! min-w-0"
                                        onClick={() =>
                                          handleViewCarePlan(activeCarePlan)
                                        }
                                        icon={
                                          <Icon
                                            name="passwordvisible"
                                            className="icon-wrapper h-4 w-4 text-primary"
                                          />
                                        }
                                        aria-label={t('form.viewCarePlan')}
                                      />
                                      {versionHistory.length > 0 && (
                                        <Button
                                          type="button"
                                          variant="none"
                                          className="p-1.5! min-w-0"
                                          title=""
                                          onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            handleOpenVersionHistory();
                                          }}
                                          icon={
                                            <Icon
                                              name="timer"
                                              className="icon-wrapper h-4 w-4 text-muted-foreground"
                                            />
                                          }
                                          aria-label={t(
                                            'form.viewPastCarePlanVersions'
                                          )}
                                        />
                                      )}
                                      {!isViewMode ? (
                                        <Button
                                          type="button"
                                          variant="none"
                                          className="p-1.5! min-w-0"
                                          isDisabled={isCarePlanDeleting}
                                          onClick={() =>
                                            void handleDeleteCarePlan(
                                              activeCarePlan.id
                                            )
                                          }
                                          icon={
                                            <Icon
                                              name="delete"
                                              className="icon-wrapper h-4 w-4 text-red"
                                            />
                                          }
                                          aria-label={t('form.deleteCarePlan')}
                                        />
                                      ) : null}
                                    </div>
                                  </li>
                                );
                              })()}
                            </ul>
                          )}
                        </div>
                      )}
                      {effectiveClientId &&
                        displayedCarePlanHistory.length > 0 && (
                          <div className="rounded-lg border border-border bg-muted overflow-hidden">
                            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
                              Care Supports History
                            </p>
                            <ul className="divide-y divide-border bg-card">
                              {displayedCarePlanHistory.map((submission) => (
                                <li
                                  key={submission.id}
                                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                                >
                                  <div className="min-w-0 flex-1">
                                    <span className="block truncate text-foreground">
                                      {submission.template?.name ??
                                        'Care Supports'}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      Version: v
                                      {submission.templateVersion?.version ??
                                        '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      variant="none"
                                      className="p-1.5! min-w-0"
                                      onClick={() =>
                                        handleViewCarePlan(submission)
                                      }
                                      icon={
                                        <Icon
                                          name="passwordvisible"
                                          className="icon-wrapper h-4 w-4 text-primary"
                                        />
                                      }
                                      aria-label="View care supports"
                                    />
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {effectiveClientId ? (
                        <div className="rounded-lg border border-border bg-muted/30 p-4">
                          <h3 className="mb-3 text-sm font-semibold text-foreground">
                            {t('clients:careChange.sectionTitle', {
                              defaultValue: 'Care change acknowledgements'
                            })}
                          </h3>
                          <ClientCareChangeHistory
                            clientId={effectiveClientId}
                            clientName={`${watch('firstName') ?? ''} ${watch('lastName') ?? ''}`.trim()}
                          />
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              )}

              {effectiveClientId && canViewContactNotes ? (
                <ClientContactNotesHistoryModal
                  isOpen={contactNotesOpen}
                  onClose={() => setContactNotesOpen(false)}
                  clientId={effectiveClientId}
                  clientName={combineName({
                    names: [watch('firstName'), watch('lastName')]
                  })}
                />
              ) : null}
            </form>
          </div>
        )}
      </ClientFormFullscreenShell>
      <Modal
        isOpen={isCategoryPickerOpen}
        onClose={() => setIsCategoryPickerOpen(false)}
        title={t('form.selectFileCategory')}
        width="md"
        id="file-category-picker-modal"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => setIsCategoryPickerOpen(false)}
              className="rounded-10px! w-full sm:w-auto"
            />
            {isCarePlanFormInputMode ? (
              <Button
                type="submit"
                form={INLINE_CARE_PLAN_FORM_ID}
                variant="filled"
                title={t('form.submit')}
                isDisabled={
                  !hasAvailableCarePlanTemplates ||
                  !selectedCarePlanTemplateId ||
                  !selectedCarePlanSchema ||
                  isCarePlanSubmitting
                }
                isLoading={isCarePlanSubmitting}
                className="rounded-10px! w-full sm:w-auto"
              />
            ) : (
              <Button
                type="button"
                variant="filled"
                title={t('form.submit')}
                onClick={handleConfirmCategoryPick}
                isDisabled={
                  !selectedCategoryId ||
                  (showFileUploadFields && pendingUploadFiles.length === 0)
                }
                className="rounded-10px! w-full sm:w-auto"
              />
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('form.whatFileCategory')}
          </p>
          <Select
            label={t('form.category')}
            placeholder={t('form.selectCategory')}
            options={activeClientFileTypes.map((type) => ({
              label: translateClientFileCategory(type.name, t),
              value: type.id
            }))}
            value={
              activeClientFileTypes
                .map((type) => ({
                  label: translateClientFileCategory(type.name, t),
                  value: type.id
                }))
                .find((option) => option.value === selectedCategoryId) ?? null
            }
            onChange={(value) => {
              setSelectedCategoryId(
                String((value as OptionTypeGlobal | null)?.value ?? '')
              );
              setCarePlanInputMode('form');
              setPendingUploadFiles([]);
              setSelectedCarePlanTemplateId('');
              setSelectedCarePlanTemplate(null);
              setSelectedCarePlanSubmission(null);
            }}
            portalRootId={true}
            menuPlacement="auto"
          />
          {isCarePlanUploadCategory && (
            <Select
              label={t('form.carePlanInputType')}
              placeholder={t('form.carePlanInputTypePlaceholder')}
              options={carePlanInputModeOptions}
              value={
                carePlanInputModeOptions.find(
                  (option) => option.value === carePlanInputMode
                ) ?? null
              }
              onChange={(value) => {
                const nextMode =
                  ((value as OptionTypeGlobal | null)?.value as
                    | 'form'
                    | 'document'
                    | undefined) ?? 'form';
                setCarePlanInputMode(nextMode);
                if (nextMode === 'document') {
                  setSelectedCarePlanTemplateId('');
                  setSelectedCarePlanTemplate(null);
                  setSelectedCarePlanSubmission(null);
                } else {
                  setPendingUploadFiles([]);
                }
              }}
              portalRootId={true}
              menuPlacement="auto"
            />
          )}
          {showFileUploadFields && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomDatePicker
                  label={t('form.effectiveDate')}
                  selected={parseClientFormDate(uploadEffectiveDate)}
                  onChange={(date) => {
                    if (!date) return;
                    const iso = formatClientFormDate(date);
                    setUploadEffectiveDate(iso);
                  }}
                  placeholderText={t('form.datePlaceholder')}
                  dateFormat="MM/dd/yyyy"
                  showIcon
                  preferOpenBelow
                  scrollIntoViewOnOpen
                  portalRootId="file-category-picker-modal"
                />
                <CustomDatePicker
                  label={t('form.expirationDate')}
                  selected={parseClientFormDate(uploadExpirationDate)}
                  onChange={(date) => {
                    if (!date) return;
                    setUploadExpirationDate(formatClientFormDate(date));
                  }}
                  placeholderText={t('form.datePlaceholder')}
                  dateFormat="MM/dd/yyyy"
                  minDate={minClientDocumentExpirationDate(uploadEffectiveDate)}
                  showIcon
                  preferOpenBelow
                  scrollIntoViewOnOpen
                  portalRootId="file-category-picker-modal"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-foreground">
                  {t('form.uploadAttachment')}{' '}
                  <span className="text-red">*</span>
                </label>
                <div
                  className="rounded-lg bg-muted p-2"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <button
                    type="button"
                    onClick={() => modalFileInputRef.current?.click()}
                    onDrop={(e) => void handleCategoryDropzoneDrop(e)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsCategoryDropzoneDragging(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsCategoryDropzoneDragging(false);
                    }}
                    className={clsx(
                      'flex min-h-[205px] w-full flex-col items-center justify-center rounded-md border border-dashed px-4 py-6 text-center transition-colors focus:outline-1 focus:outline-primary',
                      isCategoryDropzoneDragging
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card hover:border-primary/70'
                    )}
                  >
                    <Icon
                      name="upload"
                      className="icon-wrapper mb-3 h-11 w-11 text-primary"
                    />
                    <p className="text-sm font-medium text-foreground">
                      {t('form.dropFileHere')}
                    </p>
                    <p className="mt-3 max-w-[320px] text-xs leading-5 text-muted-foreground">
                      {isCarePlanDocumentInputMode
                        ? t('form.supportedFormatPdf')
                        : t('form.supportedFormatDocuments')}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-muted-foreground">
                      {t('form.or')}
                    </p>
                    <span className="mt-3 text-sm font-medium text-primary underline">
                      {t('form.browseFiles')}
                    </span>
                  </button>
                  {pendingUploadFiles.length > 0 && (
                    <ul className="mt-3 max-h-36 overflow-y-auto divide-y divide-border rounded-md border border-border bg-card">
                      {pendingUploadFiles.map((file, index) => (
                        <li
                          key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <span className="truncate">{file.name}</span>
                          <Button
                            type="button"
                            variant="none"
                            className="p-1! min-w-0"
                            onClick={() => handleRemovePendingUploadFile(index)}
                            icon={
                              <Icon
                                name="close"
                                className="icon-wrapper w-4 h-4 text-muted-foreground"
                              />
                            }
                            aria-label={t('form.removeNamedFile', {
                              filename: file.name
                            })}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {isCarePlanDocumentInputMode &&
                    pendingCarePlanPdfPreviewUrl && (
                      <div className="mt-3 overflow-hidden rounded-md border border-border bg-card">
                        <p className="border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t('form.pdfPreview')}
                        </p>
                        <iframe
                          title={t('form.carePlanPdfPreview')}
                          src={pendingCarePlanPdfPreviewUrl}
                          className="h-[min(60vh,680px)] w-full border-0 bg-card"
                        />
                      </div>
                    )}
                </div>
              </div>
            </>
          )}
          {isCarePlanFormInputMode && (
            <div className="space-y-2">
              {!hasAvailableCarePlanTemplates ? (
                <div className="rounded-md border border-orange-300 bg-orange-50 p-3 text-sm font-medium text-orange-700 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300">
                  {t('form.noCarePlanFormsAvailable')}
                </div>
              ) : (
                <>
                  <Select
                    label={t('form.selectCarePlan')}
                    placeholder={t('form.selectCarePlanPlaceholder')}
                    options={availableCarePlanTemplates.map((template) => ({
                      label: `${template.name} (v${template.currentVersion || 1})`,
                      value: template.id
                    }))}
                    value={
                      availableCarePlanTemplates
                        .map((template) => ({
                          label: `${template.name} (v${template.currentVersion || 1})`,
                          value: template.id
                        }))
                        .find(
                          (option) =>
                            option.value === selectedCarePlanTemplateId
                        ) ?? null
                    }
                    onChange={(value) => {
                      const templateId = String(
                        (value as OptionTypeGlobal | null)?.value ?? ''
                      );
                      setSelectedCarePlanTemplateId(templateId);
                      const template =
                        availableCarePlanTemplates.find(
                          (row) => row.id === templateId
                        ) ?? null;
                      setSelectedCarePlanTemplate(template);
                      setSelectedCarePlanSubmission(null);
                    }}
                    portalRootId={true}
                    menuPlacement="auto"
                  />
                  {selectedCarePlanTemplateId && selectedCarePlanSchema ? (
                    <div className="rounded-md border border-border bg-card p-3">
                      <FormRenderer
                        formId={INLINE_CARE_PLAN_FORM_ID}
                        schema={selectedCarePlanSchema}
                        mode="submit"
                        isSubmitting={isCarePlanSubmitting}
                        hideSubmitActions
                        onSubmit={handleCreateOrUpdateCarePlan}
                      />
                    </div>
                  ) : (
                    <div className="rounded-md border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                      {t('form.selectCarePlanToDisplay')}
                    </div>
                  )}
                </>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomDatePicker
                  label={t('form.effectiveDate')}
                  selected={parseClientFormDate(uploadEffectiveDate)}
                  onChange={(date) => {
                    if (!date) return;
                    const iso = formatClientFormDate(date);
                    setUploadEffectiveDate(iso);
                  }}
                  placeholderText={t('form.datePlaceholder')}
                  dateFormat="MM/dd/yyyy"
                  showIcon
                  preferOpenBelow
                  scrollIntoViewOnOpen
                  portalRootId="file-category-picker-modal"
                />
                <CustomDatePicker
                  label={t('form.expirationDate')}
                  selected={parseClientFormDate(uploadExpirationDate)}
                  onChange={(date) => {
                    if (!date) return;
                    setUploadExpirationDate(formatClientFormDate(date));
                  }}
                  placeholderText={t('form.datePlaceholder')}
                  dateFormat="MM/dd/yyyy"
                  minDate={minClientDocumentExpirationDate(uploadEffectiveDate)}
                  showIcon
                  preferOpenBelow
                  scrollIntoViewOnOpen
                  portalRootId="file-category-picker-modal"
                />
              </div>
            </div>
          )}
        </div>
      </Modal>
      <CarePlanItemPickerModal
        isOpen={isCarePlanItemPickerOpen}
        onClose={() => setIsCarePlanItemPickerOpen(false)}
        systemItems={carePlanSystemItems}
        categoryItems={carePlanCategoryConfigItems}
        customOptions={customOptions}
        addedLabelKeys={addedCarePlanLabelKeys}
        onConfirm={appendCarePlanSelections}
        onDeleteCustomOption={setCustomOptionPendingDelete}
      />
      <Modal
        isOpen={isCarePlanPickerOpen}
        onClose={() => setIsCarePlanPickerOpen(false)}
        title={t('form.selectCarePlan')}
        width="md"
      >
        <div className="flex flex-col gap-3">
          {availableCarePlanTemplates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {carePlanTemplates.length === 0
                ? t('form.noPublishedCarePlanTemplates')
                : t('form.noOtherCarePlanTemplates')}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {availableCarePlanTemplates.map((template) => (
                <li
                  key={template.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {template.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('form.versionValue', {
                        version: template.currentVersion || 1
                      })}
                    </p>
                    {template.description && (
                      <p className="truncate text-xs text-muted-foreground">
                        {template.description}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="filled"
                    title={t('form.select')}
                    onClick={() => handleSelectCarePlanTemplate(template)}
                    className="rounded-10px! shrink-0"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={isCarePlanFormOpen}
        onClose={() => setIsCarePlanFormOpen(false)}
        title={
          selectedCarePlanTemplate?.currentVersion
            ? t('form.submitCarePlanVersion', {
                version: selectedCarePlanTemplate.currentVersion
              })
            : t('form.fillCarePlan')
        }
        width="lg"
      >
        {selectedCarePlanSchema ? (
          <FormRenderer
            schema={selectedCarePlanSchema}
            mode="submit"
            isSubmitting={isCarePlanSubmitting}
            onSubmit={handleCreateOrUpdateCarePlan}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('form.loadingCarePlan')}
          </p>
        )}
      </Modal>
      <CarePlanHistoryModal
        isOpen={isCarePlanVersionHistoryOpen}
        onClose={() => setIsCarePlanVersionHistoryOpen(false)}
        title={carePlanVersionHistoryTitle}
        submissions={carePlanVersionHistorySubmissions}
        onView={(submission) => {
          setIsCarePlanVersionHistoryOpen(false);
          handleViewCarePlan(submission);
        }}
      />
      <Modal
        isOpen={isCarePlanViewOpen}
        onClose={() => setIsCarePlanViewOpen(false)}
        title={t('form.carePlan')}
        width="lg"
        id="care-plan-view-modal"
        parentClassName="z-[110]"
      >
        {selectedCarePlanSubmission?.templateVersion?.schema ? (
          <FormRenderer
            schema={selectedCarePlanSubmission.templateVersion.schema}
            mode="preview"
            initialValues={selectedCarePlanSubmission.data}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('form.carePlanSubmissionNotFound')}
          </p>
        )}
      </Modal>
      <Modal
        isOpen={Boolean(activeCarePlanPdfPreview)}
        onClose={() => {
          if (activeCarePlanPdfPreview?.url) {
            URL.revokeObjectURL(activeCarePlanPdfPreview.url);
          }
          setActiveCarePlanPdfPreview(null);
        }}
        title={activeCarePlanPdfPreview?.title ?? t('form.carePlan')}
        width="xl"
        id="care-plan-pdf-preview-modal"
        parentClassName="z-[110]"
      >
        {activeCarePlanPdfPreview ? (
          <div className="h-[min(75vh,820px)] w-full overflow-hidden rounded-md bg-muted/20">
            <iframe
              title={activeCarePlanPdfPreview.title}
              src={activeCarePlanPdfPreview.url}
              className="h-full w-full border-0 bg-card"
            />
          </div>
        ) : null}
      </Modal>
      <ConfirmationModal
        isOpen={isCarePlanReplaceConfirmOpen}
        onClose={() => setIsCarePlanReplaceConfirmOpen(false)}
        onConfirm={handleConfirmCarePlanDocumentReplace}
        title={t('form.replaceActiveCarePlanTitle')}
        description={t('form.replaceActiveCarePlanDescription')}
        confirmButtonText={t('form.replaceActiveCarePlanConfirm')}
        cancelButtonText={t('form.cancel')}
        iconName="alerttriangle"
        iconContainerClassName="bg-orange-500/10 dark:bg-orange-950/30"
        iconClassName="icon-wrapper h-6 w-6 text-orange-600"
        confirmButtonVariant="filled"
        parentClassName="z-[120]"
      />
      <DeleteModal
        isOpen={Boolean(requiredWarningState)}
        onClose={() => setRequiredWarningState(null)}
        onConfirm={() => void handleConfirmRequiredWarning()}
        title={t('form.requiredFilesMissing')}
        description={
          requiredWarningState
            ? t('form.requiredFilesMissingDescription', {
                categories: requiredWarningState.missingCategories.join(', ')
              })
            : ''
        }
        confirmButtonText={t('form.confirm')}
        cancelButtonText={t('form.goBack')}
        parentClassName="z-[110]"
      />
      <DeleteModal
        isOpen={isMedicationSupportDisableOpen}
        onClose={() => setIsMedicationSupportDisableOpen(false)}
        onConfirm={() => void handleConfirmDisableMedicationSupport()}
        title={t('form.medicationSupportDisableTitle')}
        description={t('form.medicationSupportDisableDescription')}
        confirmButtonText={t('form.medicationSupportDisableConfirm')}
        isLoading={isMedicationSupportToggling}
        parentClassName="z-[110]"
      />
      <DeleteModal
        isOpen={!!filePendingDelete}
        onClose={() => setFilePendingDelete(null)}
        onConfirm={() => void handleConfirmRemovePersisted()}
        title={t('form.removeFile')}
        description={
          filePendingDelete
            ? t('form.removeFileDescription', {
                filename: filePendingDelete.originalFilename
              })
            : ''
        }
        isLoading={isDeleteFilePending}
        parentClassName="z-[110]"
      />
      <DeleteModal
        isOpen={Boolean(customOptionPendingDelete)}
        onClose={() => setCustomOptionPendingDelete(null)}
        onConfirm={() => {
          if (customOptionPendingDelete) {
            setCustomOptions((prev) =>
              prev.filter((o) => o !== customOptionPendingDelete)
            );
            setCustomOptionPendingDelete(null);
          }
        }}
        title={t('form.deleteCustomCarePlan')}
        description={
          customOptionPendingDelete
            ? t('form.deleteCustomCarePlanDescription', {
                option: customOptionPendingDelete
              })
            : ''
        }
        confirmButtonText={t('form.delete')}
        cancelButtonText={t('form.cancel')}
        parentClassName="z-[110]"
      />
      <CarePlanChecklistModal
        isOpen={isChecklistOpen}
        onClose={() => setIsChecklistOpen(false)}
        carePlanItems={[...fields, ...otherChecklistFields]}
        carePlanSubmissions={activeCarePlan ? [activeCarePlan] : []}
        onAddCarePlan={handleAddCarePlanFromChecklist}
      />
      <LinkChecklistItemsModal
        isOpen={isLinkChecklistOpen}
        onClose={() => setIsLinkChecklistOpen(false)}
        clientId={effectiveClientId ?? null}
        carePlanItems={carePlanItemsForLinking}
        riskPlanFiles={uploadedFiles}
        fileCategoryNameById={fileCategoryNameById}
        activeCarePlanKind={activeCarePlanKind}
        activeCarePlanDocumentId={activeCarePlanDocument?.id ?? null}
        onSaveItemLink={handleSaveChecklistItemLink}
      />
      <ViewChecklistDocumentLinkModal
        isOpen={Boolean(viewLinkedChecklistItem)}
        onClose={() => setViewLinkedChecklistItem(null)}
        itemLabel={viewLinkedChecklistItem?.itemLabel ?? ''}
        documentLink={viewLinkedChecklistItem?.documentLink ?? null}
      />
      {effectiveClientId ? (
        <GenerateClientChecklistModal
          isOpen={isGenerateChecklistOpen}
          onClose={closeGenerateChecklist}
          initialJobId={checklistDeepLinkJobId}
          clientId={effectiveClientId}
          files={uploadedFiles}
          originalCategoryByTypeId={originalFileCategoryById}
          displayCategoryByTypeId={fileCategoryNameById}
          onApply={handleApplyGeneratedChecklist}
        />
      ) : null}
      {checklistReasonPrompt ? (
        <ChecklistChangeReasonModal
          isOpen
          changes={checklistReasonPrompt.changes}
          onCancel={() => closeChecklistReasonPrompt(null)}
          onConfirm={(reason) => closeChecklistReasonPrompt(reason)}
        />
      ) : null}
      <CreateResponsiblePartyModal
        isOpen={isCreateResponsiblePartyOpen}
        onClose={() => setIsCreateResponsiblePartyOpen(false)}
        clientId={effectiveClientId ?? undefined}
        onCreated={handleResponsiblePartyCreated}
      />
      {clientId ? (
        <ClientAuditExportModal
          isOpen={isAuditExportOpen}
          onClose={() => setIsAuditExportOpen(false)}
          clientId={clientId}
          clientName={combineName({
            names: [watch('firstName'), watch('lastName')]
          })}
        />
      ) : null}
    </>
  );
};

export default ClientForm;
