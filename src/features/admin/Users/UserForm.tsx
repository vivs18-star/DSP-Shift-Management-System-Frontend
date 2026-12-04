import { useEffect, useState } from 'react';

import { useGetPatientList } from '@api/patient';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useCreateUser, useGetUserById, useUpdateUser } from '@api/user';
import { AuthProvider, USER_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import AllowOneToTwoCareToggle, {
  useCanManageCareRatios
} from '@features/admin/Users/components/AllowOneToTwoCareToggle';
import { buildCareAvailabilityPayload } from '@features/care-availability/buildCareAvailabilityPayload';
import CareAvailabilityModal from '@features/care-availability/CareAvailabilityModal';
import { formDataToDBObject, formatPhoneInput } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import PasswordField from '@lib/Common/PasswordField';
import Select, { SelectOption } from '@lib/Common/Select';
import { CreateUserSchema, createUpdateUserSchema } from '@schema/userSchema';
import {
  useForm,
  Resolver,
  SubmitHandler,
  Controller,
  SubmitErrorHandler
} from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { MultiValue } from 'react-select';

import { handleEntityPhoneSubmitError } from '@/helper/entityPhoneValidation';
import { CreateUserSchemaType } from '@/types';

import type { CareAvailabilityFormState } from '@features/care-availability/careAvailabilityTypes';

const UserForm = () => {
  const params = useParams();
  const canManageCareRatios = useCanManageCareRatios();

  const { id } = params;
  const isEditMode = Boolean(id);

  const navigate = useNavigate();

  // Add DSP keeps the care draft only in this component; leaving the page
  // unmounts the form, which discards it. Nothing is sent until Submit.
  const [careDraft, setCareDraft] = useState<CareAvailabilityFormState | null>(
    null
  );
  const [isCareModalOpen, setIsCareModalOpen] = useState(false);

  const fieldsToGet = ['email', 'firstName', 'lastName', 'status', 'phone'];

  const { mutateAsync: createUser, isPending: isCreatePending } =
    useCreateUser();
  const { mutateAsync: updateUser } = useUpdateUser(id!);
  const { data: Clients } = useGetPatientList({ optionsOnly: true });

  const clientOptions =
    Clients?.map((client) => ({
      value: client?.id || '',
      label: `${client?.firstName || ''} ${client?.lastName || ''}`
    })) || [];

  const { data: userDetails } = useGetUserById(
    { id: id as string, columns: fieldsToGet },
    isEditMode
  );

  const defaultValues = {
    email: '',
    firstName: '',
    lastName: '',
    password: '',
    confirmPassword: '',
    clientIds: [],
    status: '',
    phone: '',
    allowOneToTwoCare: false
  };

  const methods = useForm<CreateUserSchemaType>({
    mode: 'onChange',
    shouldFocusError: true,
    defaultValues,
    resolver: yupResolver(
      isEditMode ? createUpdateUserSchema(id) : CreateUserSchema
    ) as unknown as Resolver<CreateUserSchemaType>
  });

  const {
    handleSubmit,
    formState: { errors },
    register,
    control,
    setError
  } = methods;

  useEffect(() => {
    if (isEditMode) {
      if (userDetails) {
        const { email, firstName, lastName, status, clientIds, phone } =
          userDetails as unknown as UserDTO & { clientIds?: string[] };
        methods.reset({
          email,
          firstName,
          lastName,
          status,
          clientIds,
          phone: phone ?? '',
          allowOneToTwoCare:
            (userDetails as unknown as UserDTO).allowOneToTwoCare ?? false
        });
      }
    }
  }, [isEditMode, userDetails]);

  const saveForm = async (formData: FormData) => {
    try {
      const dataObj = await formDataToDBObject<CreateUserSchemaType>(formData);

      if (navigator.onLine) {
        try {
          if (isEditMode) {
            const response = await updateUser(dataObj); // API expects FormData
            if (response && response.success !== false) {
              navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path);
            }
          } else {
            const response = await createUser(dataObj); // API expects FormData
            if (response && response.success !== false) {
              navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path);
            }
          }
        } catch (err) {
          handleEntityPhoneSubmitError(err, setError, { showToast: false });
        }
      }
    } catch (err) {
      console.error('Error in saveForm', err);
    }
  };

  const handleFormSubmit: SubmitHandler<CreateUserSchemaType> = async (
    data
  ) => {
    const formData = new FormData();
    if (canManageCareRatios)
      formData.append(
        'allowOneToTwoCare',
        String(Boolean(data.allowOneToTwoCare))
      );
    const fields: (keyof CreateUserSchemaType)[] = [
      'email',
      'firstName',
      'lastName',
      'phone',
      'clientIds',
      'password',
      'status'
    ];
    fields.forEach((field) => {
      const value = data[field];
      if (value !== undefined && value !== null && value !== '') {
        if (Array.isArray(value)) {
          value.forEach((val) => formData.append(field, String(val)));
        } else {
          formData.append(field, String(value));
        }
      }
    });

    if (!isEditMode) {
      formData.append('authProvider', AuthProvider.EMAIL);
      formData.append('role', USER_ROLE.DSP);
      if (careDraft) {
        formData.append(
          'careAvailability',
          JSON.stringify(buildCareAvailabilityPayload(careDraft))
        );
      }
    }

    await saveForm(formData);
  };

  const handleFormError: SubmitErrorHandler<CreateUserSchemaType> = (
    errors
  ) => {
    console.error('❌ FORM VALIDATION FAILED:', errors);
  };

  return (
    <form className="bg-card rounded-lg shadow-sm border border-border max-w-2xl w-full flex flex-col mx-auto">
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <Icon
            name="backarrow"
            onClick={() => navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path)}
            className="cursor-pointer"
          />
          <h2 className="text-lg font-medium text-foreground">
            {isEditMode ? 'Edit DSP' : 'Add DSP'}
          </h2>
        </div>
        <Button
          type="button"
          variant="outline"
          title="Update Care Availability"
          onClick={() => setIsCareModalOpen(true)}
          className="rounded-md font-medium text-sm text-foreground bg-card border-border hover:bg-muted/50!"
        />
      </div>
      <div className="w-full flex flex-col gap-4 p-6">
        <InputField
          name="firstName"
          isRequired={true}
          register={register}
          type="text"
          label="First Name"
          placeholder="Enter your first name"
          error={errors.firstName?.message}
        />
        <InputField
          name="lastName"
          isRequired={true}
          register={register}
          type="text"
          label="Last Name"
          placeholder="Enter your last name"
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
              label="Phone Number"
              placeholder="Enter Phone Number"
              value={field.value ?? ''}
              error={errors.phone?.message as string | undefined}
              onChange={(e) => field.onChange(formatPhoneInput(e.target.value))}
              onBlur={field.onBlur}
            />
          )}
        />
        <InputField
          name="email"
          isRequired={true}
          register={register}
          type="text"
          label="Email"
          placeholder="Enter your Email"
          error={errors.email?.message}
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
          render={({ field: { onChange, value } }) => (
            <Select
              label="Assign Client"
              placeholder="Select Clients"
              isMulti={true}
              options={clientOptions}
              error={errors.clientIds?.message}
              value={
                clientOptions.filter((c) => value?.includes(c.value)) || []
              }
              onChange={(val: MultiValue<SelectOption>) =>
                onChange(
                  val
                    ? (val as SelectOption[]).map((c: SelectOption) => c.value)
                    : []
                )
              }
            />
          )}
        />
        <PasswordField
          name="password"
          isRequired={isEditMode ? false : true}
          register={register}
          label="Password"
          placeholder="Enter your password"
          error={errors.password?.message}
        />
        <PasswordField
          name="confirmPassword"
          isRequired={isEditMode ? false : true}
          register={register}
          label="Confirm Password"
          placeholder="Enter Confirm password"
          error={errors.confirmPassword?.message}
        />
        <Controller
          name="status"
          control={control}
          render={({ field: { onChange, value } }) => (
            <Select
              isRequired={true}
              label="Status"
              placeholder="Select Status"
              options={[
                { value: USER_STATUS.ACTIVE, label: 'Active' },
                { value: USER_STATUS.INACTIVE, label: 'Inactive' }
              ]}
              error={errors.status?.message}
              value={
                [
                  { value: USER_STATUS.ACTIVE, label: 'Active' },
                  { value: USER_STATUS.INACTIVE, label: 'Inactive' }
                ].find((c) => c.value === value) || null
              }
              onChange={(newValue) => {
                if (Array.isArray(newValue)) {
                  // Should not happen for single select
                  onChange(undefined);
                } else if (
                  newValue &&
                  typeof newValue === 'object' &&
                  'value' in newValue
                ) {
                  onChange(newValue.value);
                } else {
                  onChange(undefined);
                }
              }}
            />
          )}
        />
        <div className="flex gap-3 pt-6 mt-2 border-t border-border">
          <Button
            variant="outline"
            title="Cancel"
            onClick={() => navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path)}
            className="w-full rounded-md font-medium text-sm text-foreground bg-card border-border hover:bg-muted/50!"
            parentClassName="flex-1"
          />
          <Button
            type="submit"
            variant="filled"
            isLoading={isCreatePending}
            title={isCreatePending ? 'Submitting...' : 'Submit'}
            className="w-full rounded-md font-medium text-sm bg-primary text-white hover:bg-primary/90!"
            parentClassName="flex-1"
            isDisabled={isCreatePending}
            onClick={handleSubmit(handleFormSubmit, handleFormError)}
          />
        </div>
      </div>
      <CareAvailabilityModal
        isOpen={isCareModalOpen}
        onClose={() => setIsCareModalOpen(false)}
        mode={isEditMode ? 'persist' : 'draft'}
        dspId={isEditMode ? id : undefined}
        draft={careDraft}
        onDraftSave={setCareDraft}
      />
    </form>
  );
};

export default UserForm;
