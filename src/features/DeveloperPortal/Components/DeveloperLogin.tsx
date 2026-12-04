import { useState } from 'react';

import { useDeveloperPortalLogin } from '@api/developerPortal';
import { getErrorToastMessage } from '@api/utils/shouldToastQueryError';
import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';

import {
  developerLoginSchema,
  type DeveloperLoginValues
} from '../schema/developerPortalSchema';

import DeveloperPortalLayout from './DeveloperPortalLayout';

const DeveloperLogin = () => {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const { mutateAsync: login, isPending } = useDeveloperPortalLogin();

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<DeveloperLoginValues>({
    defaultValues: { email: '', password: '' },
    resolver: yupResolver(developerLoginSchema)
  });

  const onSubmit: SubmitHandler<DeveloperLoginValues> = async (values) => {
    setFormError(null);
    try {
      await login({ email: values.email.trim(), password: values.password });
      navigate(DEVELOPER_PORTAL_PATHS.OVERVIEW, { replace: true });
    } catch (error) {
      setFormError(getErrorToastMessage(error));
    }
  };

  return (
    <DeveloperPortalLayout>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="max-w-md mx-auto flex flex-col gap-4 border border-border bg-card rounded-xl p-6"
        noValidate
      >
        <div>
          <h1 className="text-xl font-semibold">Sign in</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Developer Portal accounts are separate from your RiverGrand app
            login. You are signed in to the organization your account belongs
            to.
          </p>
        </div>
        <InputField<DeveloperLoginValues>
          type="email"
          name="email"
          label="Email"
          isRequired
          autoComplete="email"
          register={register}
          error={errors.email?.message}
        />
        <InputField<DeveloperLoginValues>
          type="password"
          name="password"
          label="Password"
          isRequired
          autoComplete="current-password"
          register={register}
          error={errors.password?.message}
        />
        {formError ? (
          <p role="alert" className="text-sm text-red-500">
            {formError}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="filled"
          title="Sign in"
          isLoading={isPending}
        />
        <p className="text-sm text-muted-foreground">
          No account yet?{' '}
          <Link className="underline" to={DEVELOPER_PORTAL_PATHS.REGISTER}>
            Request access
          </Link>
        </p>
      </form>
    </DeveloperPortalLayout>
  );
};

export default DeveloperLogin;
