import { useEffect } from 'react';

import { useCreateDeveloperApplication } from '@api/developerApplications';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { useForm, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  DeveloperApplicationSchema,
  type DeveloperApplicationSchemaType
} from '@/schema/developerApplicationSchema';

import type { DeveloperApplication } from '@api/types/developerApplications.dto';

interface CreateApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (application: DeveloperApplication) => void;
}

const CreateApplicationModal = ({
  isOpen,
  onClose,
  onCreated
}: CreateApplicationModalProps) => {
  const { t } = useTranslation(['developerApplications', 'common']);
  const { mutateAsync: createApplication, isPending } =
    useCreateDeveloperApplication();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<DeveloperApplicationSchemaType>({
    resolver: yupResolver(
      DeveloperApplicationSchema
    ) as Resolver<DeveloperApplicationSchemaType>,
    defaultValues: { name: '', description: '' }
  });

  useEffect(() => {
    if (isOpen) reset({ name: '', description: '' });
  }, [isOpen, reset]);

  const onSubmit = async (values: DeveloperApplicationSchemaType) => {
    try {
      const description = values.description?.trim();
      const response = await createApplication({
        name: values.name.trim(),
        ...(description ? { description } : {})
      });
      onClose();
      onCreated?.(response.data);
    } catch {
      // The mutation wrapper already shows the API error toast.
    }
  };

  const errorText = (message?: string) =>
    message ? t(message, { defaultValue: message }) : undefined;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('form.title')}
      width="sm"
      className="rounded-20px"
      footer={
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
            title={t('form.submit')}
            isLoading={isPending}
            isDisabled={isPending}
            onClick={handleSubmit(onSubmit)}
            className="w-full rounded-xl font-bold! whitespace-nowrap"
            parentClassName="flex-1"
          />
        </div>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(onSubmit)();
        }}
      >
        <InputField<DeveloperApplicationSchemaType>
          label={t('form.name')}
          placeholder={t('form.namePlaceholder')}
          isRequired
          register={register}
          name="name"
          type="text"
          error={errorText(errors.name?.message)}
        />
        <TextArea<DeveloperApplicationSchemaType>
          label={t('form.description')}
          placeholder={t('form.descriptionPlaceholder')}
          register={register}
          name="description"
          rows={3}
          error={errorText(errors.description?.message)}
        />
      </form>
    </Modal>
  );
};

export default CreateApplicationModal;
