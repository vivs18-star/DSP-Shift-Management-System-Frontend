import { useEffect } from 'react';

import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import { USER_ROLE } from '@api/types/user.dto';
import { useCreateUser } from '@api/user';
import { AuthProvider, USER_STATUS } from '@constant/index';
import { formatPhoneInput, showToast } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';

import { UserAddressFields } from '@/components/UserAddressFields';
import {
  runSubmitAddressZipValidation,
  useUsStateNameResolver
} from '@/helper/addressZipValidation';
import { handleEntityPhoneSubmitError } from '@/helper/entityPhoneValidation';
import { validationRules } from '@/helper/validation';
import {
  LOCATION_COUNTY_REQUIRED_FIELD,
  requiredAddressFields
} from '@/schema/userSchema';

type CreateResponsiblePartyForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zipCode: string;
  state: string;
  county: string;
  [LOCATION_COUNTY_REQUIRED_FIELD]?: boolean;
};

const createResponsiblePartySchema = yup.object({
  firstName: validationRules
    .string({ fieldName: 'First Name', isRequired: true, isTrim: true })
    .min(2, 'First name must be at least 2 characters long'),
  lastName: validationRules
    .string({ fieldName: 'Last Name', isRequired: true, isTrim: true })
    .min(2, 'Last name must be at least 2 characters long'),
  email: validationRules.email({
    fieldName: 'Email',
    isRequired: true,
    isTrim: true
  }),
  phone: validationRules.usPhone({
    fieldName: 'Phone Number',
    isRequired: true
  }),
  ...requiredAddressFields
});

function getCreatedIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const r = res as Record<string, unknown>;
  if (typeof r.id === 'string' && r.id.length > 0) return r.id;
  const inner = r.data;
  if (inner && typeof inner === 'object' && inner !== null) {
    const id = (inner as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return undefined;
}

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** When set, the new RP is linked to this client immediately. */
  clientId?: string;
  onCreated: (user: {
    id: string;
    firstName: string;
    lastName: string;
  }) => void;
};

const RESPONSIBLE_PARTY_MODAL_PORTAL_ROOT_ID = 'responsible-party-modal';

const CreateResponsiblePartyModal = ({
  isOpen,
  onClose,
  clientId,
  onCreated
}: Props) => {
  const { t } = useTranslation(['clients', 'common']);
  const queryClient = useQueryClient();
  const { mutateAsync: createUser, isPending } = useCreateUser();
  const resolveStateName = useUsStateNameResolver();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting }
  } = useForm<CreateResponsiblePartyForm>({
    mode: 'onChange',
    resolver: yupResolver(
      createResponsiblePartySchema
    ) as Resolver<CreateResponsiblePartyForm>,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false
    }
  });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      zipCode: '',
      state: '',
      county: '',
      [LOCATION_COUNTY_REQUIRED_FIELD]: false
    });
  }, [isOpen, reset]);

  const onSubmit = async (data: CreateResponsiblePartyForm) => {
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

      const res = await createUser({
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        address: data.address.trim(),
        city: data.city.trim(),
        zipCode: data.zipCode.trim(),
        state: data.state.trim(),
        county: data.county?.trim() || undefined,
        role: USER_ROLE.RESPONSIBLE_PARTY,
        authProvider: AuthProvider.EMAIL,
        status: USER_STATUS.ACTIVE,
        ...(clientId ? { clientIds: [clientId] } : {})
      });

      const newId = getCreatedIdFromResponse(res);
      if (!newId) {
        showToast(t('form.createResponsiblePartyMissingId'), 'ERROR');
        return;
      }

      await queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
      showToast(t('form.createResponsiblePartySuccess'), 'SUCCESS');
      onCreated({
        id: newId,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim()
      });
      onClose();
    } catch (error) {
      handleEntityPhoneSubmitError(error, setError, { showToast: true });
    }
  };

  const footer = (
    <div className="flex w-full items-center gap-4">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={onClose}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
      <Button
        variant="filled"
        title={t('form.createResponsiblePartySubmit')}
        isLoading={isPending || isSubmitting}
        isDisabled={isPending || isSubmitting}
        onClick={handleSubmit(onSubmit)}
        className="w-full rounded-xl font-bold! whitespace-nowrap"
        parentClassName="flex-1"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('form.createResponsiblePartyTitle')}
      footer={footer}
      width="md"
      className="rounded-20px"
      modalBodyRGClassName="overflow-visible"
      id={RESPONSIBLE_PARTY_MODAL_PORTAL_ROOT_ID}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {t('form.createResponsiblePartyDescription')}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label={t('form.rpFirstName')}
            placeholder={t('form.rpFirstNamePlaceholder')}
            isRequired
            register={register}
            name="firstName"
            type="text"
            error={errors.firstName?.message}
          />
          <InputField
            label={t('form.rpLastName')}
            placeholder={t('form.rpLastNamePlaceholder')}
            isRequired
            register={register}
            name="lastName"
            type="text"
            error={errors.lastName?.message}
          />
          <InputField
            label={t('form.rpEmail')}
            placeholder={t('form.rpEmailPlaceholder')}
            isRequired
            register={register}
            name="email"
            type="text"
            error={errors.email?.message}
          />
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <InputField
                name="phone"
                isRequired
                type="text"
                label={t('form.rpPhone')}
                placeholder={t('form.rpPhonePlaceholder')}
                value={field.value ?? ''}
                error={errors.phone?.message}
                onChange={(e) =>
                  field.onChange(formatPhoneInput(e.target.value))
                }
                onBlur={field.onBlur}
              />
            )}
          />
          <UserAddressFields
            control={control}
            register={register}
            setValue={setValue}
            clearErrors={clearErrors}
            errors={errors}
            addressLabel={t('form.rpAddress')}
            addressPlaceholder={t('form.rpAddressPlaceholder')}
            cityLabel={t('form.rpCity')}
            cityPlaceholder={t('form.rpCityPlaceholder')}
            zipLabel={t('form.rpZipCode')}
            zipPlaceholder={t('form.rpZipCodePlaceholder')}
            portalRootId={RESPONSIBLE_PARTY_MODAL_PORTAL_ROOT_ID}
            syncLocationCountyRequired
          />
        </div>
      </div>
    </Modal>
  );
};

export default CreateResponsiblePartyModal;
