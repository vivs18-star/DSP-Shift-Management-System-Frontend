import React, { useEffect, useMemo, useState } from 'react';

import { USER_KEYS_NAME, userQueryKeyMap } from '@api/common/user.queryKey';
import { useGetPatientList } from '@api/patient';
import { RoleDto } from '@api/repositories/roles';
import { tagsRepository } from '@api/repositories/tags';
import { useGetRoles } from '@api/roles';
import { invalidateTagAssignments, useGetTagAssignments } from '@api/tags';
import { ROLE_NAMES, USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserById, useUpdateUser } from '@api/user';
import { GEOFENCE_DISTANCE_UNITS } from '@constant/index';
import AllowOneToTwoCareToggle, {
  useCanManageCareRatios
} from '@features/admin/Users/components/AllowOneToTwoCareToggle';
import DspDemographicFields from '@features/admin/Users/components/DspDemographicFields';
import { parseDspGenderFormValue } from '@features/admin/Users/dspGenderForm';
import { formatRoleDisplayName } from '@helper/index';
import { resolveRoleIdBySlug } from '@helper/resolveRoleId';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import PasswordField from '@lib/Common/PasswordField';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import * as yup from 'yup';

import TagMultiSelect from '@/components/TagMultiSelect';
import { UserAddressFields } from '@/components/UserAddressFields';
import { formatPhoneInput, showToast } from '@/helper';
import {
  runSubmitAddressZipValidation,
  useUsStateNameResolver
} from '@/helper/addressZipValidation';
import {
  USER_PHONE_DUPLICATE_MESSAGE,
  handleEntityPhoneSubmitError,
  uniqueUserPhoneYupTest
} from '@/helper/entityPhoneValidation';
import { validationRules } from '@/helper/validation';
import {
  LOCATION_COUNTY_REQUIRED_FIELD,
  dspDemographicFieldsSchema,
  familyAwareClientIdsSchema,
  requiresUserAddress,
  userAddressFields
} from '@/schema/userSchema';
import { CreateUserSchemaType } from '@/types';

import { UserModalRoleHint, UserModalSectionHeading } from './userModalShared';

// ─── Schema ──────────────────────────────────────────────────────────────────

const createEditUserSchema = (excludeUserId?: string) =>
  yup.object({
    allowOneToTwoCare: yup.boolean().optional(),
    firstName: validationRules
      .string({ fieldName: 'First Name', isRequired: true, isTrim: true })
      .min(2, 'First name must be at least 2 characters'),
    lastName: validationRules
      .string({ fieldName: 'Last Name', isRequired: true, isTrim: true })
      .min(2, 'Last name must be at least 2 characters'),
    role: validationRules.string({
      fieldName: 'Role',
      isRequired: true,
      isTrim: true
    }),
    status: validationRules.string({
      fieldName: 'Status',
      isRequired: true,
      isTrim: true
    }),
    phone: validationRules
      .usPhone({
        fieldName: 'Phone Number',
        isRequired: true
      })
      .test('unique-user-phone', USER_PHONE_DUPLICATE_MESSAGE, (value) =>
        uniqueUserPhoneYupTest({ excludeUserId })(value)
      ),
    clientIds: familyAwareClientIdsSchema(),
    ...userAddressFields,
    ...dspDemographicFieldsSchema,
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
    })
  });

type EditUserFormType = yup.InferType<ReturnType<typeof createEditUserSchema>>;

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { labelKey: 'statusActive', value: 'ACTIVE' },
  { labelKey: 'statusInactive', value: 'INACTIVE' },
  { labelKey: 'statusInvited', value: 'INVITED' }
] as const;

const EDIT_USER_MODAL_PORTAL_ROOT_ID = 'edit-user-modal';

// ─── Component ───────────────────────────────────────────────────────────────

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
}

const EditUserModal: React.FC<EditUserModalProps> = ({
  isOpen,
  onClose,
  userId
}) => {
  const { t } = useTranslation(['allUsers', 'common']);
  const queryClient = useQueryClient();
  const loggedInUser = useSelector(currentUser);
  const canManageCareRatios = useCanManageCareRatios();
  const currentUserRole = loggedInUser?.role?.slug?.toUpperCase() || '';
  const canEditRole =
    currentUserRole === USER_ROLE.SUPERADMIN ||
    loggedInUser?.isSeededSuperAdmin === true;

  // Fetch target user data
  const { data: userData, isLoading: isUserLoading } = useGetUserById(
    {
      id: userId ?? '',
      columns: ['gender', 'dateOfBirth']
    },
    !!userId && isOpen
  );

  // DSP client options (for Assign Clients field)
  const { data: dspData } = useGetPatientList({ optionsOnly: true });
  const clientOptions =
    dspData?.map((dsp) => ({
      label: dsp ? `${dsp.firstName} ${dsp.lastName}` : '',
      value: dsp?.id || ''
    })) || [];

  // Fetch roles from API (includes both system and custom roles)
  const { data: rolesData } = useGetRoles();

  // Mutation
  const { mutateAsync: updateUser, isPending } = useUpdateUser(userId ?? '');

  const { data: assignmentRows } = useGetTagAssignments(
    'user',
    userId,
    Boolean(userId) && isOpen
  );
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [originalTagIds, setOriginalTagIds] = useState<string[]>([]);
  const [useCompanyClockOutReminder, setUseCompanyClockOutReminder] =
    useState(true);
  const [clockOutReminderDistanceValue, setClockOutReminderDistanceValue] =
    useState('');
  const [clockOutReminderDistanceUnit, setClockOutReminderDistanceUnit] =
    useState<'MILES' | 'FEET'>('MILES');
  const [clockOutReminderHours, setClockOutReminderHours] = useState('');
  const [isSaveInProgress, setIsSaveInProgress] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsSaveInProgress(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !userId) return;
    const next = assignmentRows.map((r) => r.tagId);
    setTagIds((prev) =>
      prev.length === next.length && prev.every((id, i) => id === next[i])
        ? prev
        : next
    );
    setOriginalTagIds(next);
  }, [isOpen, userId, assignmentRows]);

  useEffect(() => {
    if (!isOpen) {
      setTagIds([]);
      setOriginalTagIds([]);
    }
  }, [isOpen]);

  // Role assignment is SuperAdmin-only; options are shown only when editable.
  const allowedRoles = [
    USER_ROLE.SUPERADMIN,
    USER_ROLE.ADMIN,
    USER_ROLE.DSP,
    USER_ROLE.FAMILY,
    USER_ROLE.RESPONSIBLE_PARTY
  ];

  const hardcodedRoleOptions = Object.entries(ROLE_NAMES)
    .filter(([key]) => (allowedRoles as string[]).includes(key))
    .map(([key, label]) => ({ label, value: key }));

  const customRoleOptions = (rolesData?.data ?? [])
    .filter((role: RoleDto) => !role.isSystem)
    .map((role: RoleDto) => ({
      label: formatRoleDisplayName(role.name, role.slug),
      value: role.slug
    }));

  const roleOptions = [...hardcodedRoleOptions, ...customRoleOptions];
  const resolveStateName = useUsStateNameResolver();
  const editUserSchema = useMemo(
    () => createEditUserSchema(userId ?? undefined),
    [userId]
  );

  // Form
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    setError,
    clearErrors,
    formState: { errors }
  } = useForm<EditUserFormType>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: yupResolver(editUserSchema) as Resolver<EditUserFormType>,
    defaultValues: {
      firstName: '',
      lastName: '',
      role: USER_ROLE.DSP,
      status: 'ACTIVE',
      phone: '',
      clientIds: [],
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false,
      passwordChangeOnLogin: false,
      password: '',
      confirmPassword: '',
      gender: '',
      dateOfBirth: ''
    }
  });

  const selectedRole = watch('role');
  const isDspRole = selectedRole === USER_ROLE.DSP;
  const isFamilyRole = selectedRole === USER_ROLE.FAMILY;
  const isResponsiblePartyRole = selectedRole === USER_ROLE.RESPONSIBLE_PARTY;
  const showsAddressFields = selectedRole !== USER_ROLE.SUPERADMIN;
  const showsClientAssignment =
    isDspRole || isFamilyRole || isResponsiblePartyRole;
  const isMultiClientRole = isDspRole || isResponsiblePartyRole;
  const selectedStatus = watch('status');
  const passwordValue = watch('password');

  // Admin-set password and "change on login" are mutually exclusive modes.
  useEffect(() => {
    if (passwordValue) {
      setValue('passwordChangeOnLogin', false);
    }
  }, [passwordValue, setValue]);

  useEffect(() => {
    if (isFamilyRole) {
      const current = getValues('clientIds') ?? [];
      if (current.length > 1) {
        setValue('clientIds', [current[0]]);
      }
    } else if (!showsClientAssignment) {
      setValue('clientIds', []);
    }
  }, [isFamilyRole, showsClientAssignment, getValues, setValue]);

  const filterRoleId = useMemo(
    () => resolveRoleIdBySlug(selectedRole, rolesData?.data),
    [selectedRole, rolesData?.data]
  );

  // The API returns the user object directly, not wrapped in a data property
  const user = userData as UserDTO | undefined;
  const isResponsiblePartyUser =
    user?.role?.slug?.toUpperCase() === USER_ROLE.RESPONSIBLE_PARTY;
  const isInvited = selectedStatus === 'INVITED' || user?.status === 'INVITED';
  const isRoleLocked = isInvited || !canEditRole || isResponsiblePartyUser;

  const statusOptions = useMemo(
    () =>
      STATUS_OPTIONS.map((opt) => ({
        label: t(opt.labelKey),
        value: opt.value
      })),
    [t]
  );

  const filteredStatusOptions =
    user?.status === 'INVITED'
      ? statusOptions
      : statusOptions.filter((opt) => opt.value !== 'INVITED');

  useEffect(() => {
    if (user) {
      const hasOverride =
        user.clockOutReminderDistanceValue != null ||
        user.clockOutReminderDistanceUnit != null ||
        user.clockOutReminderHours != null;

      setUseCompanyClockOutReminder(!hasOverride);
      setClockOutReminderDistanceValue(
        user.clockOutReminderDistanceValue != null
          ? String(user.clockOutReminderDistanceValue)
          : ''
      );
      setClockOutReminderDistanceUnit(
        (user.clockOutReminderDistanceUnit as 'MILES' | 'FEET') ?? 'MILES'
      );
      setClockOutReminderHours(
        user.clockOutReminderHours != null
          ? String(user.clockOutReminderHours)
          : ''
      );

      reset({
        allowOneToTwoCare: user.allowOneToTwoCare ?? false,
        firstName: user.firstName ?? '',
        lastName: user.lastName ?? '',
        role: user.role?.slug ?? USER_ROLE.DSP,
        status: user.status ?? 'ACTIVE',
        phone: user.phone ?? '',
        clientIds: user.clientIds ?? [],
        address: user.address ?? '',
        city: user.city ?? '',
        zipCode: user.zipCode ?? '',
        state: user.state ?? '',
        county: user.county ?? '',
        [LOCATION_COUNTY_REQUIRED_FIELD]: false,
        passwordChangeOnLogin: user.mustChangePassword ?? false,
        password: '',
        confirmPassword: '',
        gender: parseDspGenderFormValue(user.gender),
        dateOfBirth: user.dateOfBirth?.trim().slice(0, 10) ?? ''
      });
    }
  }, [user, reset]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setUseCompanyClockOutReminder(true);
      setClockOutReminderDistanceValue('');
      setClockOutReminderDistanceUnit('MILES');
      setClockOutReminderHours('');
      reset({
        firstName: '',
        lastName: '',
        role: USER_ROLE.DSP,
        status: 'ACTIVE',
        phone: '',
        clientIds: [],
        address: '',
        city: '',
        zipCode: '',
        state: '',
        county: '',
        [LOCATION_COUNTY_REQUIRED_FIELD]: false,
        passwordChangeOnLogin: false,
        password: '',
        confirmPassword: '',
        gender: '',
        dateOfBirth: ''
      });
    }
  }, [isOpen, reset]);

  const onSubmit = async (formData: EditUserFormType) => {
    setIsSaveInProgress(true);
    try {
      if (requiresUserAddress(formData.role)) {
        const zipValidationMessage = await runSubmitAddressZipValidation({
          input: {
            street: formData.address,
            zip: formData.zipCode,
            city: formData.city,
            state: formData.state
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
      }

      // Invited users: status is not sent manually; backend activates when admin sets a password.
      const payload: Partial<CreateUserSchemaType> = {
        firstName: formData.firstName,
        ...(canManageCareRatios && isDspRole
          ? { allowOneToTwoCare: Boolean(formData.allowOneToTwoCare) }
          : {}),
        lastName: formData.lastName,
        phone: formData.phone,
        ...(canEditRole && !isResponsiblePartyUser
          ? { role: formData.role }
          : {}),
        clientIds:
          formData.role === USER_ROLE.FAMILY
            ? (formData.clientIds ?? []).slice(0, 1)
            : (formData.clientIds ?? []),
        email: user?.email ?? '',
        authProvider: 'EMAIL',
        passwordChangeOnLogin: formData.password
          ? false
          : (formData.passwordChangeOnLogin ?? false),
        ...(formData.role !== USER_ROLE.SUPERADMIN
          ? {
              address: formData.address?.trim() || undefined,
              city: formData.city?.trim() || undefined,
              zipCode: formData.zipCode?.trim() || undefined,
              state: formData.state?.trim() || undefined,
              county: formData.county?.trim() || undefined
            }
          : {})
      };

      if (formData.password) {
        payload.password = formData.password;
      }

      // Only send status if user is NOT invited
      if (user?.status !== 'INVITED') {
        payload.status = formData.status;
      }

      if (formData.role === USER_ROLE.DSP) {
        payload.gender = parseDspGenderFormValue(formData.gender);
        payload.dateOfBirth = formData.dateOfBirth?.trim() || '';
        if (useCompanyClockOutReminder) {
          (
            payload as CreateUserSchemaType & {
              clearClockOutReminderOverride?: boolean;
            }
          ).clearClockOutReminderOverride = true;
        } else {
          (
            payload as CreateUserSchemaType & {
              clockOutReminderDistanceValue?: number;
              clockOutReminderDistanceUnit?: 'MILES' | 'FEET';
              clockOutReminderHours?: number;
            }
          ).clockOutReminderDistanceValue = Number(
            clockOutReminderDistanceValue
          );
          (
            payload as CreateUserSchemaType & {
              clockOutReminderDistanceUnit?: 'MILES' | 'FEET';
            }
          ).clockOutReminderDistanceUnit = clockOutReminderDistanceUnit;
          (
            payload as CreateUserSchemaType & {
              clockOutReminderHours?: number;
            }
          ).clockOutReminderHours = Number(clockOutReminderHours);
        }
      }

      await updateUser(payload as CreateUserSchemaType);

      // Only update tags if they have changed from the original state
      if (
        userId &&
        JSON.stringify([...originalTagIds].sort()) !==
          JSON.stringify([...tagIds].sort())
      ) {
        try {
          await tagsRepository.replaceAssignments('user', userId, tagIds);
          invalidateTagAssignments('user', userId);
        } catch (e) {
          console.error('Failed to save user tags', e);
          showToast(
            'User was saved, but tags could not be updated. Please try again.',
            'ERROR'
          );
          return;
        }
      }

      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.userList({})
      });
      queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: userQueryKeyMap.getUserById(userId)
        });
      }
      onClose();
    } catch (error) {
      handleEntityPhoneSubmitError(error, setError, { showToast: false });
    } finally {
      setIsSaveInProgress(false);
    }
  };

  const emailValue = user?.email ?? '';

  const footer = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={onClose}
        className="w-full rounded-md font-medium text-sm text-foreground bg-card border-border hover:bg-muted/50! whitespace-nowrap sm:min-w-[120px] sm:w-auto"
        parentClassName="w-full sm:w-auto"
      />
      <Button
        variant="filled"
        title={t('editModal.updateUser')}
        isLoading={isPending || isSaveInProgress}
        isDisabled={isPending || isSaveInProgress || isUserLoading}
        onClick={handleSubmit(onSubmit)}
        className="w-full rounded-md font-medium text-sm bg-primary text-white hover:bg-primary/90! whitespace-nowrap sm:min-w-[140px] sm:w-auto"
        parentClassName="w-full sm:w-auto"
      />
    </div>
  );

  return (
    <Modal
      id={EDIT_USER_MODAL_PORTAL_ROOT_ID}
      isOpen={isOpen}
      onClose={onClose}
      title={t('editModal.title')}
      footer={footer}
      width="sm"
      className="rounded-lg shadow-xl"
      modalBodyRGClassName="max-h-[min(70dvh,560px)]"
    >
      {isUserLoading ? (
        <div className="flex flex-col gap-5 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-12 bg-muted rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4">
            <UserModalSectionHeading
              title={t('formSections.personalInformation')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <InputField
                label={t('editModal.firstName')}
                placeholder={t('editModal.firstNamePlaceholder')}
                isRequired
                register={register}
                name="firstName"
                type="text"
                error={errors.firstName?.message}
              />
              <InputField
                label={t('editModal.lastName')}
                placeholder={t('editModal.lastNamePlaceholder')}
                isRequired
                register={register}
                name="lastName"
                type="text"
                error={errors.lastName?.message}
              />
              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <InputField
                    name="phone"
                    isRequired
                    type="text"
                    label={t('editModal.phone')}
                    placeholder={t('editModal.phonePlaceholder')}
                    value={field.value ?? ''}
                    error={errors.phone?.message as string | undefined}
                    onChange={(e) =>
                      field.onChange(formatPhoneInput(e.target.value))
                    }
                    onBlur={field.onBlur}
                  />
                )}
              />
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-foreground">
                  {t('editModal.email')}
                  <span className="text-red-500"> *</span>
                </label>
                <div className="px-4 py-3 bg-Gray-100 border border-border rounded-lg text-muted-foreground text-sm select-none cursor-not-allowed min-h-[46px] flex items-center">
                  {emailValue || '—'}
                </div>
              </div>
              {isDspRole ? (
                <DspDemographicFields<EditUserFormType>
                  control={control}
                  register={register}
                  errors={errors}
                  portalRootId={EDIT_USER_MODAL_PORTAL_ROOT_ID}
                  required
                />
              ) : null}
            </div>
          </section>

          {showsAddressFields ? (
            <section className="flex flex-col gap-4">
              <UserModalSectionHeading title={t('formSections.address')} />
              <UserAddressFields
                control={control}
                register={register}
                setValue={setValue}
                clearErrors={clearErrors}
                errors={errors}
                addressLabel={t('editModal.address')}
                addressPlaceholder={t('editModal.addressPlaceholder')}
                cityLabel={t('editModal.city')}
                cityPlaceholder={t('editModal.cityPlaceholder')}
                zipLabel={t('editModal.zipCode')}
                zipPlaceholder={t('editModal.zipCodePlaceholder')}
                portalRootId={EDIT_USER_MODAL_PORTAL_ROOT_ID}
                syncLocationCountyRequired
              />
            </section>
          ) : null}

          <section className="flex flex-col gap-4">
            <UserModalSectionHeading
              title={t('formSections.passwordAndSecurity')}
            />
            <CheckboxField
              label={t('editModal.passwordChangeOnLogin')}
              name="passwordChangeOnLogin"
              id="passwordChangeOnLogin"
              register={register}
              control={control}
            />
            <p className="text-xs text-muted-foreground -mt-2">
              {t('editModal.passwordChangeOnLoginHint')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <PasswordField
                name="password"
                register={register}
                label={t('editModal.newPassword')}
                placeholder={t('editModal.newPasswordPlaceholder')}
                error={errors.password?.message}
              />
              <PasswordField
                name="confirmPassword"
                register={register}
                label={t('editModal.confirmPassword')}
                placeholder={t('editModal.confirmPasswordPlaceholder')}
                error={errors.confirmPassword?.message}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t('editModal.passwordHint')}
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <UserModalSectionHeading title={t('formSections.roleAndAccess')} />
            {canManageCareRatios && isDspRole && (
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <Controller
                name="role"
                control={control}
                render={({ field }) => (
                  <div className="flex flex-col gap-1">
                    <Select
                      label={t('editModal.role')}
                      isRequired
                      options={roleOptions}
                      value={roleOptions.find(
                        (opt) => opt.value === field.value
                      )}
                      onChange={(val) => {
                        if (val && !Array.isArray(val) && 'value' in val) {
                          field.onChange(val.value);
                        }
                      }}
                      error={errors.role?.message}
                      isDisabled={isRoleLocked}
                    />
                    {isInvited && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700 rounded-lg px-3 py-2 mt-1">
                        ⚠️ {t('editModal.roleLockedInvited')}
                      </p>
                    )}
                    {isResponsiblePartyUser && !isInvited && (
                      <UserModalRoleHint>
                        {t('editModal.roleLockedResponsibleParty')}
                      </UserModalRoleHint>
                    )}
                    {!canEditRole && !isInvited && !isResponsiblePartyUser && (
                      <UserModalRoleHint>
                        {t('editModal.roleLockedSuperAdminOnly')}
                      </UserModalRoleHint>
                    )}
                  </div>
                )}
              />
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <div className="flex flex-col gap-1">
                    <Select
                      label={t('editModal.status')}
                      isRequired
                      options={filteredStatusOptions}
                      value={filteredStatusOptions.find(
                        (opt) => opt.value === field.value
                      )}
                      onChange={(val) => {
                        if (val && !Array.isArray(val) && 'value' in val) {
                          field.onChange(val.value);
                        }
                      }}
                      error={errors.status?.message}
                      isDisabled={isInvited}
                    />
                    {isInvited && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700 rounded-lg px-3 py-2 mt-1">
                        ⚠️ {t('editModal.statusLockedInvited')}
                      </p>
                    )}
                  </div>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              {showsClientAssignment ? (
                <Controller
                  name="clientIds"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={
                        isFamilyRole
                          ? t('editModal.assignClientRequired')
                          : t('editModal.assignClients')
                      }
                      isRequired={isFamilyRole}
                      isMulti={isMultiClientRole}
                      options={clientOptions}
                      value={
                        isMultiClientRole
                          ? clientOptions.filter((opt) =>
                              field.value?.includes(opt.value)
                            )
                          : (clientOptions.find(
                              (opt) => field.value?.[0] === opt.value
                            ) ?? null)
                      }
                      onChange={(val) => {
                        if (isMultiClientRole) {
                          if (Array.isArray(val)) {
                            field.onChange(
                              val.map((v: OptionTypeGlobal) => v.value)
                            );
                          } else {
                            field.onChange([]);
                          }
                          return;
                        }

                        if (val && !Array.isArray(val) && 'value' in val) {
                          field.onChange([(val as OptionTypeGlobal).value]);
                        } else {
                          field.onChange([]);
                        }
                      }}
                      error={errors.clientIds?.message}
                      placeholder={
                        isFamilyRole
                          ? t('editModal.selectClient')
                          : t('editModal.selectClients')
                      }
                    />
                  )}
                />
              ) : null}
              <div
                className={showsClientAssignment ? 'min-w-0' : 'sm:col-span-2'}
              >
                <TagMultiSelect
                  roleId={filterRoleId}
                  value={tagIds}
                  onChange={setTagIds}
                  label={t('editModal.tagsOptional')}
                />
              </div>
            </div>

            {selectedRole === USER_ROLE.DSP ? (
              <div className="border border-border rounded-lg p-4 flex flex-col gap-4">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    {t('editModal.clockOutReminder.title')}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('editModal.clockOutReminder.description')}
                  </p>
                </div>

                <CheckboxField
                  label={t('editModal.clockOutReminder.useCompanyDefaults')}
                  name="useCompanyClockOutReminder"
                  id="useCompanyClockOutReminder"
                  isChecked={useCompanyClockOutReminder}
                  onChange={(e) =>
                    setUseCompanyClockOutReminder(e.target.checked)
                  }
                />

                {!useCompanyClockOutReminder ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <InputField
                      label={t('editModal.clockOutReminder.distanceValue')}
                      name="clockOutReminderDistanceValue"
                      type="number"
                      step="any"
                      value={clockOutReminderDistanceValue}
                      onChange={(e) =>
                        setClockOutReminderDistanceValue(e.target.value)
                      }
                      placeholder={t(
                        'editModal.clockOutReminder.distanceValuePlaceholder'
                      )}
                    />
                    <Select
                      label={t('editModal.clockOutReminder.distanceUnit')}
                      options={GEOFENCE_DISTANCE_UNITS.map((unit) => ({
                        label: t(
                          `editModal.clockOutReminder.distanceUnits.${unit.value}`
                        ),
                        value: unit.value
                      }))}
                      value={{
                        label: t(
                          `editModal.clockOutReminder.distanceUnits.${clockOutReminderDistanceUnit}`
                        ),
                        value: clockOutReminderDistanceUnit
                      }}
                      onChange={(val) => {
                        if (val && !Array.isArray(val) && 'value' in val) {
                          setClockOutReminderDistanceUnit(
                            val.value as 'MILES' | 'FEET'
                          );
                        }
                      }}
                    />
                    <div className="sm:col-span-2">
                      <InputField
                        label={t('editModal.clockOutReminder.hours')}
                        name="clockOutReminderHours"
                        type="number"
                        step="any"
                        value={clockOutReminderHours}
                        onChange={(e) =>
                          setClockOutReminderHours(e.target.value)
                        }
                        placeholder={t(
                          'editModal.clockOutReminder.hoursPlaceholder'
                        )}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>
      )}
    </Modal>
  );
};

export default EditUserModal;
