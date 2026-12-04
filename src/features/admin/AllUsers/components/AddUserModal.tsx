import React, { useEffect, useMemo, useState } from 'react';

import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import { useGetPatientList } from '@api/patient';
import { RoleDto } from '@api/repositories/roles';
import { tagsRepository } from '@api/repositories/tags';
import { useGetRoles } from '@api/roles';
import { invalidateTagAssignments } from '@api/tags';
import { ROLE_NAMES, USER_ROLE } from '@api/types/user.dto';
import { useInviteUser } from '@api/user';
import { AuthProvider } from '@constant/index';
import AllowOneToTwoCareToggle, {
  useCanManageCareRatios
} from '@features/admin/Users/components/AllowOneToTwoCareToggle';
import DspDemographicFields from '@features/admin/Users/components/DspDemographicFields';
import { parseDspGenderFormValue } from '@features/admin/Users/dspGenderForm';
import {
  formatPhoneInput,
  formatRoleDisplayName,
  showToast
} from '@helper/index';
import { resolveRoleIdBySlug } from '@helper/resolveRoleId';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, Controller, Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import TagMultiSelect from '@/components/TagMultiSelect';
import { UserAddressFields } from '@/components/UserAddressFields';
import {
  runSubmitAddressZipValidation,
  useUsStateNameResolver
} from '@/helper/addressZipValidation';
import { handleEntityPhoneSubmitError } from '@/helper/entityPhoneValidation';
import {
  LOCATION_COUNTY_REQUIRED_FIELD,
  InviteUserSchema,
  requiresUserAddress
} from '@/schema/userSchema';
import { InviteUserSchemaType } from '@/types';

import { UserModalSectionHeading } from './userModalShared';

function getCreatedIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const r = res as Record<string, unknown>;
  if (typeof r.id === 'string' && r.id.length > 0) return r.id;
  const inner = r.data;
  if (typeof inner === 'string' && inner.length > 0) return inner;
  if (inner && typeof inner === 'object' && inner !== null) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return undefined;
}

const ADD_USER_MODAL_PORTAL_ROOT_ID = 'add-user-modal';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRole?: string;
  onCreated?: () => void;
}

const AddUserModal: React.FC<AddUserModalProps> = ({
  isOpen,
  onClose,
  initialRole,
  onCreated
}) => {
  const { t } = useTranslation(['allUsers', 'common']);
  const queryClient = useQueryClient();
  const { mutateAsync: inviteUser, isPending } = useInviteUser();
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [isSaveInProgress, setIsSaveInProgress] = useState(false);
  const { data: dspData } = useGetPatientList({ optionsOnly: true });
  const { data: rolesData } = useGetRoles();
  const user = useSelector(currentUser);
  const canManageCareRatios = useCanManageCareRatios();
  const currentUserRole = user?.role?.slug || '';
  const dspOptions =
    dspData?.map((dsp) => ({
      label: dsp ? `${dsp.firstName} ${dsp.lastName}` : '',
      value: dsp?.id || ''
    })) || [];

  const allowedRoles =
    currentUserRole === USER_ROLE.ADMIN
      ? [
          USER_ROLE.ADMIN,
          USER_ROLE.DSP,
          USER_ROLE.FAMILY,
          USER_ROLE.RESPONSIBLE_PARTY
        ]
      : currentUserRole === USER_ROLE.SUPERADMIN
        ? [
            USER_ROLE.SUPERADMIN,
            USER_ROLE.ADMIN,
            USER_ROLE.DSP,
            USER_ROLE.FAMILY,
            USER_ROLE.RESPONSIBLE_PARTY
          ]
        : [];

  const hardcodedRoleOptions = Object.entries(ROLE_NAMES)
    .filter(([key]) => (allowedRoles as string[]).includes(key))
    .map(([key, label]) => ({
      label,
      value: key
    }));

  const customRoleOptions = (rolesData?.data ?? [])
    .filter((role: RoleDto) => !role.isSystem)
    .map((role: RoleDto) => ({
      label: formatRoleDisplayName(role.name, role.slug),
      value: role.slug
    }));

  const roleOptions = [...hardcodedRoleOptions, ...customRoleOptions];
  const resolveStateName = useUsStateNameResolver();

  const getDefaultRole = () => {
    if (
      initialRole &&
      (allowedRoles as string[]).includes(initialRole.toUpperCase())
    ) {
      return initialRole.toUpperCase();
    }
    return 'DSP';
  };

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
  } = useForm<InviteUserSchemaType>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    resolver: yupResolver(InviteUserSchema) as Resolver<InviteUserSchemaType>,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      role: getDefaultRole(),
      allowOneToTwoCare: false,
      clientIds: [],
      authProvider: AuthProvider.EMAIL,
      phone: '',
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false,
      gender: '',
      dateOfBirth: ''
    }
  });

  const selectedRole = watch('role');
  const isDspRole = selectedRole === USER_ROLE.DSP;
  const isFamilyRole = selectedRole === USER_ROLE.FAMILY;
  const isResponsiblePartyRole = selectedRole === USER_ROLE.RESPONSIBLE_PARTY;
  const showsAddressFields = selectedRole !== USER_ROLE.SUPERADMIN;
  const isResponsiblePartyCreate =
    initialRole?.toUpperCase() === USER_ROLE.RESPONSIBLE_PARTY;
  const showsClientAssignment =
    isDspRole || isFamilyRole || isResponsiblePartyRole;
  const isMultiClientRole = isDspRole || isResponsiblePartyRole;

  useEffect(() => {
    if (!isOpen) return;
    reset({
      firstName: '',
      lastName: '',
      email: '',
      role: getDefaultRole(),
      allowOneToTwoCare: false,
      clientIds: [],
      authProvider: AuthProvider.EMAIL,
      phone: '',
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false,
      gender: '',
      dateOfBirth: ''
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when modal opens / initial role changes
  }, [isOpen, initialRole]);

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

  useEffect(() => {
    if (!isOpen) {
      setTagIds([]);
      setIsSaveInProgress(false);
    }
  }, [isOpen]);

  const onSubmit = async (data: InviteUserSchemaType) => {
    setIsSaveInProgress(true);
    try {
      if (requiresUserAddress(data.role)) {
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
      }

      const payload: InviteUserSchemaType = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        role: data.role,
        ...(canManageCareRatios && data.role === USER_ROLE.DSP
          ? { allowOneToTwoCare: Boolean(data.allowOneToTwoCare) }
          : {}),
        authProvider: AuthProvider.EMAIL,
        clientIds:
          data.role === USER_ROLE.FAMILY
            ? (data.clientIds ?? []).slice(0, 1)
            : data.clientIds || [],
        address: data.address ?? '',
        city: data.city ?? '',
        zipCode: data.zipCode ?? '',
        state: data.state ?? '',
        county: data.county ?? '',
        ...(data.role === USER_ROLE.DSP
          ? {
              gender: parseDspGenderFormValue(data.gender),
              dateOfBirth: data.dateOfBirth?.trim() || ''
            }
          : {})
      };

      const res = await inviteUser(payload);
      const newId = getCreatedIdFromResponse(res);
      if (!newId) {
        showToast(
          'User was invited but the server did not return an id. Refresh the list before trying again.',
          'ERROR'
        );
        return;
      }
      if (tagIds.length > 0) {
        try {
          await tagsRepository.replaceAssignments('user', newId, tagIds);
          invalidateTagAssignments('user', newId);
        } catch (e) {
          console.error('Failed to save user tags', e);
          queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
          showToast(
            'User was invited, but tags could not be saved. Edit the user to retry tags.',
            'ERROR'
          );
          reset();
          setTagIds([]);
          onCreated?.();
          onClose();
          return;
        }
      }
      queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
      reset();
      setTagIds([]);
      onCreated?.();
      onClose();
    } catch (error) {
      handleEntityPhoneSubmitError(error, setError, { showToast: false });
    } finally {
      setIsSaveInProgress(false);
    }
  };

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
        title={t('addUser')}
        isLoading={isPending || isSaveInProgress}
        isDisabled={isPending || isSaveInProgress}
        onClick={handleSubmit(onSubmit)}
        className="w-full rounded-md font-medium text-sm bg-primary text-white hover:bg-primary/90! whitespace-nowrap sm:min-w-[140px] sm:w-auto"
        parentClassName="w-full sm:w-auto"
      />
    </div>
  );

  return (
    <Modal
      id={ADD_USER_MODAL_PORTAL_ROOT_ID}
      isOpen={isOpen}
      onClose={onClose}
      title={t('addModal.title')}
      footer={footer}
      width="sm"
      className="rounded-lg shadow-xl"
      modalBodyRGClassName="max-h-[min(70dvh,560px)]"
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
          <UserModalSectionHeading
            title={t('formSections.personalInformation')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
            <InputField
              label={t('addModal.firstName')}
              placeholder={t('addModal.firstNamePlaceholder')}
              isRequired
              register={register}
              name="firstName"
              type="text"
              error={errors.firstName?.message}
            />
            <InputField
              label={t('addModal.lastName')}
              placeholder={t('addModal.lastNamePlaceholder')}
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
                  label={t('addModal.phone')}
                  placeholder={t('addModal.phonePlaceholder')}
                  value={field.value ?? ''}
                  error={errors.phone?.message as string | undefined}
                  onChange={(e) =>
                    field.onChange(formatPhoneInput(e.target.value))
                  }
                  onBlur={field.onBlur}
                />
              )}
            />
            <InputField
              label={t('addModal.email')}
              placeholder={t('addModal.emailPlaceholder')}
              isRequired
              register={register}
              name="email"
              type="text"
              error={errors.email?.message}
            />
            {isDspRole ? (
              <DspDemographicFields
                control={control}
                register={register}
                errors={errors}
                portalRootId={ADD_USER_MODAL_PORTAL_ROOT_ID}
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
              addressLabel={t('addModal.address')}
              addressPlaceholder={t('addModal.addressPlaceholder')}
              cityLabel={t('addModal.city')}
              cityPlaceholder={t('addModal.cityPlaceholder')}
              zipLabel={t('addModal.zipCode')}
              zipPlaceholder={t('addModal.zipCodePlaceholder')}
              portalRootId={ADD_USER_MODAL_PORTAL_ROOT_ID}
              syncLocationCountyRequired
            />
          </section>
        ) : null}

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
          {!isResponsiblePartyCreate ? (
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('addModal.role')}
                  isRequired
                  options={roleOptions}
                  value={roleOptions.find(
                    (opt: { value: string; label: string }) =>
                      opt.value === field.value
                  )}
                  onChange={(val) => {
                    if (
                      val != null &&
                      typeof val === 'object' &&
                      !Array.isArray(val) &&
                      'value' in val
                    ) {
                      field.onChange((val as { value: string }).value);
                    }
                  }}
                  error={errors.role?.message}
                  isDisabled={Boolean(
                    initialRole &&
                    initialRole.toUpperCase() === USER_ROLE.RESPONSIBLE_PARTY
                  )}
                />
              )}
            />
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
            {showsClientAssignment ? (
              <Controller
                name="clientIds"
                control={control}
                render={({ field }) => (
                  <Select
                    label={
                      isFamilyRole
                        ? t('addModal.assignClientRequired')
                        : t('addModal.assignClients')
                    }
                    isRequired={isFamilyRole}
                    isMulti={isMultiClientRole}
                    options={dspOptions}
                    value={
                      isMultiClientRole
                        ? dspOptions.filter((opt) =>
                            field.value?.includes(opt.value)
                          )
                        : (dspOptions.find(
                            (opt) => field.value?.[0] === opt.value
                          ) ?? null)
                    }
                    onChange={(val: unknown) => {
                      if (isMultiClientRole) {
                        if (Array.isArray(val)) {
                          field.onChange(
                            (val as { value: string }[]).map((v) => v.value)
                          );
                        } else {
                          field.onChange([]);
                        }
                        return;
                      }

                      if (
                        val != null &&
                        typeof val === 'object' &&
                        !Array.isArray(val) &&
                        'value' in val
                      ) {
                        field.onChange([(val as { value: string }).value]);
                      } else {
                        field.onChange([]);
                      }
                    }}
                    error={errors.clientIds?.message}
                    placeholder={
                      isFamilyRole
                        ? t('addModal.selectClient')
                        : t('addModal.selectClients')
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
          <div className="text-sm text-muted-foreground bg-muted/60 border border-border p-3 rounded-lg">
            <p>{t('addModal.inviteNote')}</p>
          </div>
        </section>
      </div>
    </Modal>
  );
};

export default AddUserModal;
