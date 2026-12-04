import { useState } from 'react';

import { useDeveloperPortalRegister } from '@api/developerPortal';
import { getErrorToastMessage } from '@api/utils/shouldToastQueryError';
import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import { useForm, type Resolver, type SubmitHandler } from 'react-hook-form';
import { Link } from 'react-router-dom';

import {
  developerRegisterSchema,
  type DeveloperRegisterValues
} from '../schema/developerPortalSchema';

import DeveloperPortalLayout from './DeveloperPortalLayout';

const DeveloperRegister = () => {
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const { mutateAsync: registerAccount, isPending } =
    useDeveloperPortalRegister();

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<DeveloperRegisterValues>({
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      orgId: '',
      password: '',
      confirmPassword: ''
    },
    resolver: yupResolver(
      developerRegisterSchema
    ) as Resolver<DeveloperRegisterValues>
  });

  const onSubmit: SubmitHandler<DeveloperRegisterValues> = async (values) => {
    setFormError(null);
    try {
      const response = await registerAccount({
        email: values.email.trim(),
        password: values.password,
        orgId: values.orgId.trim(),
        ...(values.firstName?.trim()
          ? { firstName: values.firstName.trim() }
          : {}),
        ...(values.lastName?.trim() ? { lastName: values.lastName.trim() } : {})
      });
      setSubmittedMessage(
        response.message ||
          'Registration received. An Altis administrator must approve the account before you can sign in.'
      );
    } catch (error) {
      setFormError(getErrorToastMessage(error));
    }
  };

  if (submittedMessage) {
    return (
      <DeveloperPortalLayout>
        <div className="max-w-md mx-auto flex flex-col gap-4 border border-border bg-card rounded-xl p-6">
          <h1 className="text-xl font-semibold">Request received</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {submittedMessage}
          </p>
          <Link className="underline text-sm" to={DEVELOPER_PORTAL_PATHS.LOGIN}>
            Back to sign in
          </Link>
        </div>
      </DeveloperPortalLayout>
    );
  }

  return (
    <DeveloperPortalLayout>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="max-w-md mx-auto flex flex-col gap-4 border border-border bg-card rounded-xl p-6"
        noValidate
      >
        <div>
          <h1 className="text-xl font-semibold">Request developer access</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Your account joins one organization and stays pending until an
            Altis administrator approves it.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputField<DeveloperRegisterValues>
            type="text"
            name="firstName"
            label="First name"
            autoComplete="given-name"
            register={register}
            error={errors.firstName?.message}
          />
          <InputField<DeveloperRegisterValues>
            type="text"
            name="lastName"
            label="Last name"
            autoComplete="family-name"
            register={register}
            error={errors.lastName?.message}
          />
        </div>
        <InputField<DeveloperRegisterValues>
          type="email"
          name="email"
          label="Email"
          isRequired
          autoComplete="email"
          register={register}
          error={errors.email?.message}
        />
        <InputField<DeveloperRegisterValues>
          type="text"
          name="orgId"
          label="Organization ID"
          isRequired
          register={register}
          error={errors.orgId?.message}
        />
        <InputField<DeveloperRegisterValues>
          type="password"
          name="password"
          label="Password"
          isRequired
          autoComplete="new-password"
          register={register}
          error={errors.password?.message}
        />
        <InputField<DeveloperRegisterValues>
          type="password"
          name="confirmPassword"
          label="Confirm password"
          isRequired
          autoComplete="new-password"
          register={register}
          error={errors.confirmPassword?.message}
        />
        {formError ? (
          <p role="alert" className="text-sm text-red-500">
            {formError}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="filled"
          title="Request access"
          isLoading={isPending}
        />
        <p className="text-sm text-muted-foreground">
          Already approved?{' '}
          <Link className="underline" to={DEVELOPER_PORTAL_PATHS.LOGIN}>
            Sign in
          </Link>
        </p>
      </form>
    </DeveloperPortalLayout>
  );
};

export default DeveloperRegister;
