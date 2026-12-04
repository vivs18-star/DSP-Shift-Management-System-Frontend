import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import {
  downloadCareCoordinatorFile,
  type FileListRowDTO,
  type FilesListPayload,
  useDeleteFile,
  useDspFilesList,
  useUploadDspAdminFiles
} from '@api/files';
import { useGetPatientList } from '@api/patient';
import { tagsRepository } from '@api/repositories/tags';
import { userRepository } from '@api/repositories/user';
import { useGetRoles } from '@api/roles';
import { useGetSystemConfigByCategory } from '@api/systemConfig';
import { invalidateTagAssignments, useGetTagAssignments } from '@api/tags';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import { ROLE_NAMES, USER_ROLE, UserDTO } from '@api/types/user.dto';
import {
  careAvailabilityKeys,
  useDspCareAvailability,
  useInviteUser,
  useUpdateUser,
  useGetUserById
} from '@api/user';
import {
  AuthProvider,
  SYSTEM_CONFIG_CATEGORY,
  USER_STATUS
} from '@constant/index';
import ClientFormFullscreenShell from '@features/admin/Clients/components/ClientFormFullscreenShell';
import ClientFormSectionHeading from '@features/admin/Clients/components/ClientFormSectionHeading';
import AllowOneToTwoCareToggle, {
  useCanManageCareRatios
} from '@features/admin/Users/components/AllowOneToTwoCareToggle';
import { resolveRoleIdBySlug } from '@helper/resolveRoleId';
import { validationRules } from '@helper/validation';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import PasswordField from '@lib/Common/PasswordField';
import Select from '@lib/Common/Select';
import {
  FILE_MAGIC_PROFILE,
  validateFilesMagicBytes
} from '@lib/fileValidation';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useForm, Controller, Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';

import { StateCountyMultiFields } from '@/components/StateCountyMultiFields';
import TagMultiSelect from '@/components/TagMultiSelect';
import { UserAddressFields } from '@/components/UserAddressFields';
import {
  normalizeUserStateCounties,
  parseHomeCountyFromUser,
  parseHomeStateFromUser,
  parseUserStateCountiesFromUser,
  userStateCountiesForApi,
  UserStateCountyEntry
} from '@/constants/userStateCounties';
import {
  buildCareAvailabilityPayload,
  careProfileToUpdatePayload
} from '@/features/care-availability/buildCareAvailabilityPayload';
import CareAvailabilityModal from '@/features/care-availability/CareAvailabilityModal';
import type {
  CareAvailabilityDTO,
  CareAvailabilityFormState
} from '@/features/care-availability/careAvailabilityTypes';
import { formatFileSize, showToast, formatPhoneInput } from '@/helper';
import {
  runSubmitAddressZipValidation,
  useUsStateNameResolver
} from '@/helper/addressZipValidation';
import { formatDateTime12Hour } from '@/helper/dateUtils';
import {
  USER_PHONE_DUPLICATE_MESSAGE,
  handleEntityPhoneSubmitError,
  uniqueUserPhoneYupTest
} from '@/helper/entityPhoneValidation';
import {
  countyWhenLocationApiHasCounties,
  LOCATION_COUNTY_REQUIRED_FIELD,
  locationCountyRequiredFieldSchema,
  dspDateOfBirthYup,
  dspGenderYup
} from '@/schema/userSchema';
import { CreateUserSchemaType } from '@/types';

import { FILE_DOCUMENT_TYPE_OPTIONS } from '../Files/constants';

import DspDemographicFields from './components/DspDemographicFields';
import { DSP_FORM_PORTAL_ROOT_ID } from './dspFormTabs.constants';
import { parseDspGenderFormValue } from './dspGenderForm';

const createAddDSPSchema = (
  excludeUserId?: string | (() => string | undefined)
) =>
  yup.object({
    allowOneToTwoCare: yup.boolean().optional(),
    firstName: validationRules
      .string({
        fieldName: 'First Name',
        isRequired: true,
        isTrim: true
      })
      .min(2, 'First name must be at least 2 characters long'),
    lastName: validationRules
      .string({
        fieldName: 'Last Name',
        isRequired: true,
        isTrim: true
      })
      .min(2, 'Last name must be at least 2 characters long'),
    email: validationRules.email({
      fieldName: 'Email',
      isRequired: true,
      isTrim: true
    }),
    role: yup.string().default('DSP'),
    status: validationRules
      .string({
        fieldName: 'Status',
        isRequired: false,
        isTrim: true
      })
      .optional(),
    dspType: yup.string().optional(),
    address: yup.string().trim().required('Address is required'),
    city: yup.string().trim().required('City is required'),
    zipCode: yup
      .string()
      .trim()
      .length(5, 'Zip Code must be exactly 5 digits')
      .required('Zip Code is required'),
    state: yup
      .string()
      .trim()
      .test('address-state-or-coverage', 'State is required', function (value) {
        const entries = this.parent?.stateCounties as
          | UserStateCountyEntry[]
          | undefined;
        if (Array.isArray(entries) && entries.length > 0) return true;
        return Boolean(value?.trim());
      }),
    ...locationCountyRequiredFieldSchema,
    county: countyWhenLocationApiHasCounties,
    stateCounties: yup
      .array()
      .of(
        yup.object({
          state: validationRules.string({
            fieldName: 'State',
            isRequired: true,
            isTrim: true
          }),
          counties: yup
            .array()
            .of(yup.string().defined())
            .default([])
            .defined()
            .test(
              'counties-when-available',
              'Select at least one county for each state',
              function (value) {
                if (this.parent?.countyRequired !== true) {
                  return true;
                }
                return (value?.length ?? 0) >= 1;
              }
            ),
          countyRequired: yup.boolean().optional()
        })
      )
      .min(1, 'Select at least one state'),
    clientIds: yup.array().of(yup.string().defined()).optional(),
    phone: validationRules
      .usPhone({
        fieldName: 'Phone Number',
        isRequired: true
      })
      .test('unique-user-phone', USER_PHONE_DUPLICATE_MESSAGE, (value) =>
        uniqueUserPhoneYupTest({ excludeUserId })(value)
      ),
    passwordChangeOnLogin: yup.boolean().default(false),
    password: validationRules
      .string({
        fieldName: 'New Password',
        isRequired: false,
        isTrim: true
      })
      .min(8, 'Password must be at least 8 characters')
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]/,
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      )
      .optional()
      .transform((value) => value || undefined),
    confirmPassword: yup.string().when('password', {
      is: (value: string | undefined) => Boolean(value),
      then: () =>
        validationRules
          .string({
            fieldName: 'Confirm Password',
            isRequired: true,
            isTrim: true
          })
          .oneOf([yup.ref('password')], 'Passwords do not match'),
      otherwise: (schema) => schema.optional().transform(() => undefined)
    }),
    gender: dspGenderYup({ required: true }),
    dateOfBirth: dspDateOfBirthYup({ required: true })
  });

type AddDSPSchemaType = yup.InferType<ReturnType<typeof createAddDSPSchema>>;

/** Default document type for in-modal DSP uploads (matches admin Upload File modal). */
const DSP_UPLOAD_DOCUMENT_TYPE =
  FILE_DOCUMENT_TYPE_OPTIONS.find((o) => o.value === 'Other')?.value ?? 'Other';

interface AddDSPModalProps {
  isOpen: boolean;
  onClose: () => void;
  editId?: string;
}

/**
 * Create / invite API may return id as `data.id`, top-level `id`, or `data` as the id string.
 */
function getCreatedIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const r = res as Record<string, unknown>;

  if (typeof r.id === 'string' && r.id.length > 0) {
    return r.id;
  }

  const inner = r.data;
  if (typeof inner === 'string' && inner.length > 0) {
    return inner;
  }
  if (inner && typeof inner === 'object' && inner !== null) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) {
      return id;
    }
  }

  return undefined;
}

const EMPTY_CARE_FORM = (
  acceptingNewClients: boolean
): CareAvailabilityFormState => ({
  acceptingNewClients,
  emergencyShiftCoverage: false,
  ableToTransport: false,
  hasOwnVehicle: false,
  medicationManagement: false,
  medicalEquipment: false,
  pbspSupport: false,
  oisCertification: false,
  aboutMe: '',
  options: [],
  selectedIds: {},
  availability: {},
  explanations: {}
});

function unwrapCareProfile(value: unknown): CareAvailabilityDTO {
  if (
    value &&
    typeof value === 'object' &&
    'data' in value &&
    value.data &&
    typeof value.data === 'object' &&
    'acceptingNewClients' in value.data
  ) {
    return value.data as CareAvailabilityDTO;
  }
  return value as CareAvailabilityDTO;
}

function formatDateOfBirthForInput(value: string | null | undefined): string {
  if (!value?.trim()) return '';
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : trimmed;
}

const AddDSPModal: React.FC<AddDSPModalProps> = ({
  isOpen,
  onClose,
  editId
}) => {
  const { t } = useTranslation(['users', 'common']);
  const isEditMode = !!editId;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stagedFilesListRef = useRef<HTMLDivElement>(null);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [filePendingDelete, setFilePendingDelete] =
    useState<FileListRowDTO | null>(null);
  const [createdDspId, setCreatedDspId] = useState<string | null>(null);
  const [isCareModalOpen, setIsCareModalOpen] = useState(false);
  const [careDraft, setCareDraft] = useState<CareAvailabilityFormState | null>(
    null
  );
  const [acceptingNewClients, setAcceptingNewClients] = useState(false);
  const acceptingBaselineRef = useRef(false);
  const appliedCareProfileRef = useRef(false);
  const updateHookId = editId ?? createdDspId ?? '';
  const excludeDspUserIdRef = useRef<string | undefined>(undefined);
  excludeDspUserIdRef.current = editId ?? createdDspId ?? undefined;
  const dspSchema = useMemo(
    () => createAddDSPSchema(() => excludeDspUserIdRef.current),
    []
  );

  const queryClient = useQueryClient();
  const { mutateAsync: inviteUser, isPending: isInvitePending } =
    useInviteUser();
  const { mutateAsync: updateUser, isPending: isUpdatePending } =
    useUpdateUser(updateHookId);
  const { mutateAsync: uploadDspFiles, isPending: isUploadPending } =
    useUploadDspAdminFiles();
  const { mutateAsync: deletePersistedFile, isPending: isDeleteFilePending } =
    useDeleteFile();

  const { data: dspData } = useGetPatientList({ optionsOnly: true });
  const { data: rolesData } = useGetRoles();
  const dspRoleId = useMemo(
    () => resolveRoleIdBySlug(USER_ROLE.DSP, rolesData?.data),
    [rolesData?.data]
  );

  const { data: userResponse, isPending: isUserDetailsPending } =
    useGetUserById(
      {
        id: editId || '',
        columns: [
          'email',
          'firstName',
          'lastName',
          'status',
          'phone',
          'state',
          'county',
          'stateCounties',
          'gender',
          'dateOfBirth'
        ]
      },
      isEditMode
    );
  const canManageCareRatios = useCanManageCareRatios();
  const userDetails = userResponse as UserDTO | undefined;

  const isStatusLockedInvite =
    isEditMode && userDetails?.status === USER_STATUS.INVITED;

  const {
    data: careProfileResponse,
    isPending: isCareProfilePending,
    isFetching: isCareProfileFetching
  } = useDspCareAvailability(editId ?? '', isOpen && isEditMode);
  const careProfile = isEditMode
    ? unwrapCareProfile(careProfileResponse)
    : null;

  const { data: filesPage, isFetching: isFilesFetching } = useDspFilesList(
    editId ?? null,
    isOpen && isEditMode && Boolean(editId)
  );

  const uploadedFiles: FileListRowDTO[] =
    (filesPage as FilesListPayload | undefined)?.data ?? [];

  const dspOptions =
    dspData?.map((dsp) => ({
      label: dsp ? `${dsp.firstName} ${dsp.lastName}` : '',
      value: dsp?.id || ''
    })) || [];

  const statusOptions = useMemo(
    () => [
      { label: t('modals.addDsp.statusActive'), value: USER_STATUS.ACTIVE },
      { label: t('modals.addDsp.statusInactive'), value: USER_STATUS.INACTIVE }
    ],
    [t]
  );

  const invitedStatusOption = useMemo(
    () => ({
      label: t('modals.addDsp.statusInvited'),
      value: USER_STATUS.INVITED
    }),
    [t]
  );

  const { data: dspTypes } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.DSP_TYPE
  );
  const dspTypeOptions =
    (dspTypes as SystemConfigItem[])?.map((dspType) => ({
      label: dspType.label,
      value: dspType.id,
      data: dspType
    })) || [];

  const { data: dspAssignmentRows = [] } = useGetTagAssignments(
    'user',
    editId,
    isOpen && Boolean(editId)
  );
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);

  useEffect(() => {
    if (!editId) return;
    if (!Array.isArray(dspAssignmentRows)) return;
    const next = dspAssignmentRows.map((r) => r.tagId);
    setTagIds(next);
    setOriginalTagIds(next);
  }, [editId, dspAssignmentRows]);

  useEffect(() => {
    if (!isOpen) {
      setTagIds([]);
      setOriginalTagIds([]);
    }
  }, [isOpen]);

  const resolveStateName = useUsStateNameResolver();

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting }
  } = useForm<AddDSPSchemaType>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: yupResolver(dspSchema) as Resolver<AddDSPSchemaType>,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      role: ROLE_NAMES.DSP,
      allowOneToTwoCare: false,
      clientIds: [],
      dspType: '',
      phone: '',
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false,
      stateCounties: [] as UserStateCountyEntry[],
      passwordChangeOnLogin: false,
      password: '',
      confirmPassword: '',
      gender: '',
      dateOfBirth: ''
    }
  });

  const passwordValue = watch('password');
  const passwordChangeOnLoginValue = watch('passwordChangeOnLogin');

  useEffect(() => {
    if (passwordValue) {
      setValue('passwordChangeOnLogin', false);
    }
  }, [passwordValue, setValue]);

  useEffect(() => {
    if (passwordChangeOnLoginValue) {
      setValue('password', '');
      setValue('confirmPassword', '');
    }
  }, [passwordChangeOnLoginValue, setValue]);

  useEffect(() => {
    if (!isOpen) setFilePendingDelete(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setStagedFiles([]);
      setCreatedDspId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (stagedFiles.length > 0) {
      stagedFilesListRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [stagedFiles.length]);

  useEffect(() => {
    if (isEditMode && userDetails) {
      reset({
        firstName: userDetails.firstName || '',
        lastName: userDetails.lastName || '',
        email: userDetails.email || '',
        role: ROLE_NAMES.DSP,
        allowOneToTwoCare: userDetails.allowOneToTwoCare ?? false,
        clientIds: userDetails.clientIds || [],
        status: userDetails.status || USER_STATUS.ACTIVE,
        dspType: '',
        phone: userDetails.phone || '',
        address: userDetails.address || '',
        city: userDetails.city || '',
        zipCode: userDetails.zipCode || '',
        state: parseHomeStateFromUser(userDetails),
        county: parseHomeCountyFromUser(userDetails),
        stateCounties: parseUserStateCountiesFromUser(userDetails),
        [LOCATION_COUNTY_REQUIRED_FIELD]: false,
        passwordChangeOnLogin: userDetails.mustChangePassword ?? false,
        password: '',
        confirmPassword: '',
        gender: parseDspGenderFormValue(userDetails.gender),
        dateOfBirth: formatDateOfBirthForInput(userDetails.dateOfBirth)
      });
    } else if (!isEditMode && isOpen) {
      reset({
        firstName: '',
        lastName: '',
        email: '',
        role: ROLE_NAMES.DSP,
        allowOneToTwoCare: false,
        clientIds: [],
        dspType: '',
        phone: '',
        address: '',
        city: '',
        zipCode: '',
        state: '',
        county: '',
        [LOCATION_COUNTY_REQUIRED_FIELD]: false,
        stateCounties: [] as UserStateCountyEntry[],
        passwordChangeOnLogin: false,
        password: '',
        confirmPassword: '',
        gender: '',
        dateOfBirth: ''
      });
    }
  }, [isEditMode, userDetails, reset, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setIsCareModalOpen(false);
      setCareDraft(null);
      setAcceptingNewClients(false);
      acceptingBaselineRef.current = false;
      appliedCareProfileRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isEditMode || !careProfile) return;
    // Cached data can be stale (the DSP may have answered the email offer);
    // wait for the refetch so the toggle shows the server's current value.
    if (isCareProfileFetching) return;
    acceptingBaselineRef.current = Boolean(careProfile.acceptingNewClients);
    if (appliedCareProfileRef.current) return;
    appliedCareProfileRef.current = true;
    setAcceptingNewClients(Boolean(careProfile.acceptingNewClients));
  }, [isOpen, isEditMode, careProfile, isCareProfileFetching]);

  const handleAcceptingNewClientsChange = (checked: boolean) => {
    appliedCareProfileRef.current = true;
    setAcceptingNewClients(checked);
    setCareDraft((prev) =>
      prev ? { ...prev, acceptingNewClients: checked } : prev
    );
  };

  const persistAcceptingNewClients = async (dspId: string) => {
    if (editId) {
      if (acceptingNewClients === acceptingBaselineRef.current) return;
      const latest = unwrapCareProfile(
        await userRepository.getDspCareAvailability(dspId)
      );
      if (latest.acceptingNewClients === acceptingNewClients) {
        acceptingBaselineRef.current = acceptingNewClients;
        return;
      }
      await userRepository.updateDspCareAvailability(
        dspId,
        careProfileToUpdatePayload(latest, acceptingNewClients)
      );
      acceptingBaselineRef.current = acceptingNewClients;
      queryClient.invalidateQueries({
        queryKey: careAvailabilityKeys.byId(dspId)
      });
      return;
    }

    const form = careDraft
      ? { ...careDraft, acceptingNewClients }
      : acceptingNewClients
        ? EMPTY_CARE_FORM(true)
        : null;
    if (!form) return;
    await userRepository.updateDspCareAvailability(
      dspId,
      buildCareAvailabilityPayload(form)
    );
  };

  const onSubmit = async (data: AddDSPSchemaType) => {
    try {
      const zipValidationMessage = await runSubmitAddressZipValidation({
        input: {
          street: data.address,
          zip: data.zipCode,
          city: data.city,
          state: data.state
        },
        resolveStateName,
        setError,
        clearErrors,
        zipField: 'zipCode',
        cityField: 'city',
        stateField: 'state'
      });
      if (zipValidationMessage) {
        showToast(zipValidationMessage, 'ERROR');
        return;
      }

      const formStateCounties = normalizeUserStateCounties(
        (data.stateCounties ?? []).map((entry) => ({
          state: entry.state,
          counties: entry.counties ?? []
        }))
      );
      const stateCounties = userStateCountiesForApi(formStateCounties);

      const address = data.address.trim();
      const city = data.city.trim();
      const zipCode = data.zipCode.trim();
      const state = data.state?.trim() || undefined;
      const county = data.county?.trim() || undefined;

      const baseUpdate: Partial<CreateUserSchemaType> = {
        ...(canManageCareRatios
          ? { allowOneToTwoCare: Boolean(data.allowOneToTwoCare) }
          : {}),
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        address,
        city,
        zipCode,
        state,
        county,
        stateCounties,
        role: ROLE_NAMES.DSP,
        authProvider: AuthProvider.EMAIL,
        clientIds: data.clientIds || [],
        passwordChangeOnLogin: data.password
          ? false
          : (data.passwordChangeOnLogin ?? false),
        gender: parseDspGenderFormValue(data.gender),
        dateOfBirth: data.dateOfBirth?.trim() || ''
      };

      if (data.password) {
        baseUpdate.password = data.password;
      }

      let targetDspId: string | undefined;

      if (editId) {
        await updateUser({
          ...baseUpdate,
          ...(userDetails?.status !== USER_STATUS.INVITED && {
            status: data.status || USER_STATUS.ACTIVE
          })
        });
        targetDspId = editId;
      } else if (createdDspId) {
        await updateUser({
          ...baseUpdate
        });
        targetDspId = createdDspId;
      } else {
        const invited = await inviteUser({
          ...(canManageCareRatios
            ? { allowOneToTwoCare: Boolean(data.allowOneToTwoCare) }
            : {}),
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          address,
          city,
          zipCode,
          state,
          county,
          stateCounties,
          role: 'DSP',
          authProvider: AuthProvider.EMAIL,
          clientIds: data.clientIds || [],
          gender: parseDspGenderFormValue(data.gender),
          dateOfBirth: data.dateOfBirth?.trim() || ''
        });
        const newId = getCreatedIdFromResponse(invited);
        if (!newId) {
          showToast(t('modals.addDsp.inviteMissingIdError'), 'ERROR');
          return;
        }
        setCreatedDspId(newId);
        targetDspId = newId;
      }

      // Only update tags if they have changed from the original state
      if (
        targetDspId &&
        JSON.stringify([...originalTagIds].sort()) !==
          JSON.stringify([...tagIds].sort())
      ) {
        try {
          await tagsRepository.replaceAssignments('user', targetDspId, tagIds);
          invalidateTagAssignments('user', targetDspId);
        } catch (e) {
          console.error('Failed to save DSP tags', e);
          showToast(
            'DSP was saved, but tags could not be updated. Please try again.',
            'ERROR'
          );
          return;
        }
      }

      if (stagedFiles.length > 0) {
        if (!targetDspId) {
          showToast(t('modals.addDsp.uploadMissingIdError'), 'ERROR');
          return;
        }
        const formData = new FormData();
        formData.append('relatedEntityType', 'DSP');
        formData.append('relatedEntityId', targetDspId);
        formData.append('documentType', DSP_UPLOAD_DOCUMENT_TYPE);
        stagedFiles.forEach((file) => {
          formData.append('files', file);
        });
        await uploadDspFiles({ dspId: targetDspId, formData });
      }

      if (targetDspId) {
        try {
          await persistAcceptingNewClients(targetDspId);
        } catch {
          showToast(
            'DSP was saved, but care availability could not be saved. Open Update Care Availability and save again.',
            'ERROR'
          );
          return;
        }
      }

      queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
      setStagedFiles([]);
      setCreatedDspId(null);
      setCareDraft(null);
      onClose();
    } catch (error) {
      handleEntityPhoneSubmitError(error, setError, { showToast: false });
    }
  };

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files?.length) return;
    const picked = Array.from(files);
    const { accepted, rejected } = await validateFilesMagicBytes(
      picked,
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    rejected.forEach(({ file, message }) => {
      showToast(`${file.name}: ${message}`, 'ERROR');
    });
    if (accepted.length > 0) {
      setStagedFiles((prev) => [...prev, ...accepted]);
    }
    e.target.value = '';
  };

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadPersisted = async (row: FileListRowDTO) => {
    try {
      await downloadCareCoordinatorFile(row.id, row.originalFilename);
    } catch {
      showToast(t('modals.addDsp.downloadError'), 'ERROR');
    }
  };

  const handleConfirmRemovePersisted = async () => {
    if (!filePendingDelete) return;
    try {
      await deletePersistedFile(filePendingDelete.id);
      setFilePendingDelete(null);
    } catch {
      /* error toast from mutation */
    }
  };

  const isSavePending =
    isSubmitting ||
    isInvitePending ||
    isUpdatePending ||
    isUploadPending ||
    isDeleteFilePending;
  const showFormSkeleton = isEditMode && isUserDetailsPending;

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
          title={isEditMode ? t('saveDsp') : t('addDsp')}
          isLoading={isSavePending}
          isDisabled={showFormSkeleton || isSavePending}
          onClick={handleSubmit(onSubmit, () => {
            showToast(t('formFooterHint'), 'ERROR');
          })}
          className="rounded-10px font-semibold! px-8 w-full sm:w-auto"
          parentClassName="w-full min-w-0 sm:w-auto"
        />
      </div>
    </div>
  );

  const personalInformationFields = (
    <>
      <ClientFormSectionHeading title={t('formSections.personalInformation')} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
        <div className="flex flex-col gap-4">
          <InputField
            label={t('form.firstName')}
            placeholder={t('form.firstNamePlaceholder')}
            isRequired
            register={register}
            name="firstName"
            type="text"
            error={errors.firstName?.message}
          />
          <InputField
            label={t('form.email')}
            placeholder={t('form.emailPlaceholder')}
            isRequired
            register={register}
            name="email"
            type="text"
            isDisabled={isEditMode}
            className={isEditMode ? 'bg-muted/50' : ''}
            error={errors.email?.message}
          />
          <InputField
            label={t('form.role')}
            placeholder={t('form.rolePlaceholder')}
            isRequired
            register={register}
            name="role"
            type="text"
            isDisabled
            className="bg-muted/50 cursor-not-allowed"
            error={errors.role?.message}
          />
          {isEditMode && userDetails && isStatusLockedInvite && (
            <Select
              label={t('form.dspStatus')}
              options={[invitedStatusOption]}
              value={invitedStatusOption}
              onChange={() => undefined}
              isDisabled
              placeholder={t('form.selectStatus')}
              className="bg-muted/50 cursor-not-allowed"
              portalRootId={DSP_FORM_PORTAL_ROOT_ID}
            />
          )}
          {isEditMode && userDetails && !isStatusLockedInvite && (
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('form.dspStatus')}
                  options={statusOptions}
                  value={statusOptions.find((opt) => opt.value === field.value)}
                  onChange={(val) =>
                    field.onChange((val as { value: string })?.value)
                  }
                  error={errors.status?.message}
                  placeholder={t('form.selectStatus')}
                  portalRootId={DSP_FORM_PORTAL_ROOT_ID}
                />
              )}
            />
          )}
          <Controller
            name="dspType"
            control={control}
            render={({ field }) => (
              <Select
                label={t('form.dspType')}
                options={dspTypeOptions}
                value={dspTypeOptions.find((opt) => opt.value === field.value)}
                onChange={(val) =>
                  field.onChange((val as { value: string })?.value)
                }
                error={errors.dspType?.message}
                placeholder={t('form.selectType')}
                portalRootId={DSP_FORM_PORTAL_ROOT_ID}
              />
            )}
          />
          <DspDemographicFields
            control={control}
            register={register}
            errors={errors}
            portalRootId={DSP_FORM_PORTAL_ROOT_ID}
            required
          />
        </div>

        <div className="flex flex-col gap-4">
          <InputField
            label={t('form.lastName')}
            placeholder={t('form.lastNamePlaceholder')}
            isRequired
            register={register}
            name="lastName"
            type="text"
            error={errors.lastName?.message}
          />
          {canManageCareRatios && true && (
            <Controller
              name="allowOneToTwoCare"
              control={control}
              render={({ field }) => (
                <AllowOneToTwoCareToggle
                  checked={Boolean(field.value)}
                  onChange={field.onChange}
                />
              )}
            />
          )}
          <Controller
            name="clientIds"
            control={control}
            render={({ field }) => (
              <Select
                label={t('form.assignClients')}
                isMulti={true}
                options={dspOptions}
                value={dspOptions.filter((opt) =>
                  field.value?.includes(opt.value)
                )}
                onChange={(val) => {
                  if (Array.isArray(val)) {
                    field.onChange(
                      (val as { value: string }[]).map((v) => v.value)
                    );
                  } else {
                    field.onChange([]);
                  }
                }}
                error={errors.clientIds?.message}
                placeholder={t('form.selectClients')}
                portalRootId={DSP_FORM_PORTAL_ROOT_ID}
              />
            )}
          />
          <TagMultiSelect
            roleId={dspRoleId}
            value={tagIds}
            onChange={setTagIds}
            label={t('form.tagsOptional')}
          />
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
                error={errors.phone?.message as string | undefined}
                onChange={(e) =>
                  field.onChange(formatPhoneInput(e.target.value))
                }
                onBlur={field.onBlur}
              />
            )}
          />
        </div>
      </div>
    </>
  );

  const addressSection = (
    <section className="flex flex-col gap-4">
      <ClientFormSectionHeading title={t('formSections.address')} />
      <UserAddressFields
        control={control}
        register={register}
        setValue={setValue}
        clearErrors={clearErrors}
        errors={errors}
        includeStateCounty
        addressLabel={t('form.address')}
        addressPlaceholder={t('form.addressPlaceholder')}
        cityLabel={t('form.city')}
        cityPlaceholder={t('form.cityPlaceholder')}
        zipLabel={t('form.zipCode')}
        zipPlaceholder={t('form.zipCodePlaceholder')}
        portalRootId={DSP_FORM_PORTAL_ROOT_ID}
        syncLocationCountyRequired
      />
    </section>
  );

  const securitySection = (
    <section className="flex flex-col gap-4">
      <ClientFormSectionHeading title={t('modals.addDsp.securityTitle')} />
      <p className="text-sm text-muted-foreground -mt-2">
        {t('modals.addDsp.securityDescription')}
      </p>

      <div className="flex flex-col gap-4">
        <CheckboxField
          label={t('form.passwordChangeOnLogin')}
          name="passwordChangeOnLogin"
          id="passwordChangeOnLogin"
          register={register}
          control={control}
        />
        <p className="text-xs text-muted-foreground -mt-3 pl-6">
          {t('modals.addDsp.passwordChangeHint')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
          <PasswordField
            name="password"
            register={register}
            label={t('form.newPassword')}
            placeholder={t('form.newPasswordPlaceholder')}
            error={errors.password?.message}
          />

          <PasswordField
            name="confirmPassword"
            register={register}
            label={t('form.confirmPassword')}
            placeholder={t('form.confirmPasswordPlaceholder')}
            error={errors.confirmPassword?.message}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {t('modals.addDsp.passwordOptionalHint')}
        </p>
      </div>
    </section>
  );

  const documentsSection = (
    <section className="flex flex-col gap-3">
      <ClientFormSectionHeading title={t('modals.addDsp.filesTitle')} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between -mt-1">
        <p className="text-sm text-muted-foreground min-w-0 flex-1">
          {t('modals.addDsp.filesDescription')}
        </p>
        <input
          ref={fileInputRef}
          id="dsp-file-input"
          type="file"
          className="sr-only"
          multiple
          onChange={handleFileInputChange}
          aria-label={t('modals.addDsp.selectFilesAria')}
        />
        <Button
          type="button"
          variant="outline"
          title={t('form.uploadFiles')}
          isDisabled={isSavePending}
          onClick={handleUploadClick}
          icon={<Icon name="upload" className="icon-wrapper w-4 h-4" />}
          isIconFirst
          iconOnlyOnMobile
          className="rounded-10px shrink-0"
        />
      </div>
      {isEditMode && editId && (
        <div
          className="rounded-lg border border-border bg-muted overflow-hidden"
          role="region"
          aria-label={t('modals.addDsp.uploadedFilesAria')}
        >
          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
            {t('modals.addDsp.uploadedFiles')}
            {isFilesFetching ? ` ${t('modals.addDsp.updating')}` : ''}
          </p>
          {uploadedFiles.length === 0 && isFilesFetching ? (
            <div className="relative min-h-[120px] bg-card">
              <SectionLoader
                className="bg-card/90"
                size="h-10 w-10 border-[4px]!"
              />
            </div>
          ) : uploadedFiles.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted-foreground bg-card">
              {t('modals.addDsp.noFilesUploaded')}
            </p>
          ) : (
            <ul className="divide-y divide-border max-h-48 overflow-y-auto">
              {uploadedFiles.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm bg-card sm:flex-nowrap"
                >
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {row.originalFilename}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums text-xs">
                    {formatFileSize(row.byteSize)}
                  </span>
                  <span className="shrink-0 text-muted-foreground text-xs max-sm:w-full">
                    {formatDateTime12Hour(row.createdAt)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0 max-sm:ml-auto">
                    <Button
                      type="button"
                      variant="none"
                      isIconFirst
                      onClick={() => void handleDownloadPersisted(row)}
                      isDisabled={isDeleteFilePending}
                      icon={
                        <Icon
                          name="download"
                          className="icon-wrapper w-4 h-4 text-teal-900"
                        />
                      }
                      className="p-1.5! min-w-0"
                    >
                      <span className="sr-only">
                        {t('modals.addDsp.downloadFile', {
                          filename: row.originalFilename
                        })}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="none"
                      isIconFirst
                      onClick={() => setFilePendingDelete(row)}
                      isDisabled={isDeleteFilePending}
                      icon={
                        <Icon
                          name="delete"
                          className="icon-wrapper w-4 h-4 text-red"
                        />
                      }
                      className="p-1.5! min-w-0"
                    >
                      <span className="sr-only">
                        {t('modals.addDsp.removeFile', {
                          filename: row.originalFilename
                        })}
                      </span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {stagedFiles.length > 0 && (
        <div
          ref={stagedFilesListRef}
          className="rounded-lg border border-border bg-muted overflow-hidden"
          role="region"
          aria-label={t('modals.addDsp.selectedFilesAria')}
        >
          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground border-b border-border bg-card/80">
            {t('modals.addDsp.selectedFiles', {
              count: stagedFiles.length
            })}
          </p>
          <ul className="divide-y divide-border max-h-48 overflow-y-auto">
            {stagedFiles.map((file, index) => (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                className="flex items-center gap-3 px-3 py-2.5 text-sm bg-card"
              >
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {file.name}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatFileSize(file.size)}
                </span>
                <Button
                  type="button"
                  variant="none"
                  onClick={() => removeStagedFile(index)}
                  icon={
                    <Icon
                      name="close"
                      className="icon-wrapper w-4 h-4 text-muted-foreground"
                    />
                  }
                  className="p-1! shrink-0"
                  aria-label={t('modals.addDsp.removeFile', {
                    filename: file.name
                  })}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {t('modals.addDsp.uploadOnSave', {
          action: isEditMode ? t('saveDsp') : t('addDsp')
        })}
      </p>
    </section>
  );

  return (
    <>
      <ClientFormFullscreenShell
        isOpen={isOpen}
        onClose={onClose}
        title={isEditMode ? t('editDsp') : t('addNewDsp')}
        footer={saveFooter}
        portalRootId={DSP_FORM_PORTAL_ROOT_ID}
        backAriaLabel="Back to DSP list"
        showCloseButton={false}
        contentClassName={clsx(
          showFormSkeleton && 'flex flex-col min-h-[240px]'
        )}
      >
        {showFormSkeleton ? (
          <div className="relative flex-1 min-h-[320px]">
            <SectionLoader className="bg-card/90" />
          </div>
        ) : (
          <form
            className="flex flex-col gap-6 pb-2"
            onSubmit={(e) => e.preventDefault()}
          >
            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  className="w-fit rounded-md bg-blue-100 px-3 py-2 text-left text-sm font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
                  onClick={() => setIsCareModalOpen(true)}
                >
                  Update Care Availability
                </button>
                <CheckboxField
                  id="dsp-accepting-new-clients"
                  label="Accepting new Clients"
                  isChecked={acceptingNewClients}
                  isDisabled={
                    isEditMode &&
                    (isCareProfilePending ||
                      (isCareProfileFetching &&
                        !appliedCareProfileRef.current))
                  }
                  onChange={(event) =>
                    handleAcceptingNewClientsChange(event.target.checked)
                  }
                />
              </div>
            </section>
            {personalInformationFields}
            {addressSection}
            <StateCountyMultiFields
              control={control}
              setValue={setValue}
              name="stateCounties"
              error={errors.stateCounties?.message}
              stateRequired
              countyRequired
              portalRootId={DSP_FORM_PORTAL_ROOT_ID}
            />
            {isEditMode ? securitySection : null}
            {documentsSection}
          </form>
        )}
      </ClientFormFullscreenShell>
      <CareAvailabilityModal
        isOpen={isCareModalOpen}
        onClose={() => setIsCareModalOpen(false)}
        mode={editId ? 'persist' : 'draft'}
        dspId={editId}
        draft={careDraft}
        onDraftSave={setCareDraft}
        hideAcceptingNewClients
        acceptingNewClients={acceptingNewClients}
        onPersisted={(saved) => {
          acceptingBaselineRef.current = saved;
        }}
        parentClassName="z-[80]"
      />
      <DeleteModal
        isOpen={!!filePendingDelete}
        onClose={() => setFilePendingDelete(null)}
        onConfirm={() => void handleConfirmRemovePersisted()}
        title={t('form.removeFile')}
        description={
          filePendingDelete
            ? t('modals.addDsp.removeFileDescription', {
                filename: filePendingDelete.originalFilename
              })
            : ''
        }
        isLoading={isDeleteFilePending}
        parentClassName="z-[60]"
      />
    </>
  );
};

export default AddDSPModal;
