import { useEffect, useMemo, useRef } from 'react';

import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import SignatureField from '@lib/Common/SignatureCanvas';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';
import type { UseFormReturn } from 'react-hook-form';

type ShiftAcknowledgementProps = {
  methods: UseFormReturn<NewShiftFormSchemaType>;
  nameReadOnly: boolean;
  onSignatureChange: (signature: string) => void;
  variant: 'page' | 'modal';
  sectionId: string;
  /** When true, signature canvas adopts the typed name in a signature font. */
  adoptTypedNameSignature?: boolean;
};

function renderNameSignatureDataUrl(name: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#111827';
  ctx.font = '48px "Segoe Script", "Brush Script MT", cursive';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.trim().slice(0, 40), 24, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

const ShiftAcknowledgement = ({
  methods,
  nameReadOnly,
  onSignatureChange,
  variant,
  sectionId,
  adoptTypedNameSignature = false
}: ShiftAcknowledgementProps) => {
  const { t } = useTranslation('dsp');
  const {
    register,
    watch,
    setValue,
    formState: { errors }
  } = methods;
  const attestationName = watch('attestationName') || '';
  const lastAdoptedNameRef = useRef('');

  const adoptedPreview = useMemo(() => {
    if (!adoptTypedNameSignature || !attestationName.trim()) return null;
    return attestationName.trim();
  }, [adoptTypedNameSignature, attestationName]);

  useEffect(() => {
    if (!adoptTypedNameSignature) return;
    const trimmed = attestationName.trim();
    if (!trimmed || trimmed === lastAdoptedNameRef.current) return;
    lastAdoptedNameRef.current = trimmed;
    const dataUrl = renderNameSignatureDataUrl(trimmed);
    if (!dataUrl) return;
    onSignatureChange(dataUrl);
    setValue('signature', dataUrl, { shouldDirty: true, shouldValidate: true });
  }, [adoptTypedNameSignature, attestationName, onSignatureChange, setValue]);

  const hasAckError = Boolean(
    errors.attestation || errors.attestationName || errors.signature
  );

  return (
    <section
      id={sectionId}
      tabIndex={hasAckError ? -1 : undefined}
      data-clock-out-error={hasAckError ? 'true' : undefined}
      className={clsx(
        'flex scroll-mt-24 flex-col gap-5 border border-border bg-card p-4 sm:p-5',
        variant === 'modal' ? 'rounded-lg bg-muted/25' : 'rounded-2xl'
      )}
    >
      <div>
        <h4
          className={clsx(
            'font-semibold text-foreground',
            variant === 'modal'
              ? 'text-lg leading-7'
              : 'text-13px uppercase tracking-wider sm:text-sm'
          )}
        >
          {variant === 'modal'
            ? t('newShift.sections.acknowledgment')
            : t('newShift.sections.attestation')}
        </h4>
        {variant === 'modal' ? (
          <p className="mt-1 text-xs leading-normal text-muted-foreground">
            {t('newShift.sections.attestationHint')}
          </p>
        ) : null}
      </div>

      <div className="inline-flex flex-col">
        <CheckboxField
          id={`${sectionId}-attestation`}
          isChecked={Boolean(watch('attestation'))}
          onChange={(event) =>
            setValue('attestation', event.target.checked, {
              shouldValidate: true
            })
          }
          label={
            <span className="leading-5">
              {t('newShift.sections.attestationText')}
              <span className="ml-1 text-destructive">*</span>
            </span>
          }
          error={errors.attestation?.message}
          className="border-border! checked:border-primary!"
          parentClassName="items-start max-w-full"
          labelClass="leading-5 flex-1"
        />
      </div>

      <div>
        <InputField
          id={`${sectionId}-name`}
          name="attestationName"
          isRequired
          register={register}
          type="text"
          label={
            nameReadOnly
              ? t('newShift.yourNameLabelLocked', {
                  defaultValue: 'Your Name'
                })
              : t('newShift.yourNameLabel')
          }
          placeholder={t('newShift.legalNamePlaceholder')}
          value={watch('attestationName') || ''}
          readOnly={nameReadOnly}
          aria-readonly={nameReadOnly}
          inputClassName={
            nameReadOnly ? 'cursor-default bg-muted/40' : undefined
          }
          error={errors.attestationName?.message}
        />
        {nameReadOnly ? (
          <p className="mt-1 text-xs text-muted-foreground">
            {t('newShift.clockOut.autofilledNameHint')}
          </p>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">
            {t('newShift.clockOut.editableNameHint', {
              defaultValue: 'Name is autofilled and editable.'
            })}
          </p>
        )}
      </div>

      {adoptTypedNameSignature && adoptedPreview ? (
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-6">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            {t('newShift.clockOut.signaturePreview')}
          </p>
          <p
            className="text-3xl font-medium text-foreground"
            style={{
              fontFamily: '"Segoe Script", "Brush Script MT", cursive'
            }}
          >
            {adoptedPreview}
          </p>
        </div>
      ) : (
        <SignatureField
          name={`${sectionId}-signature`}
          value={watch('signature')}
          onChange={onSignatureChange}
          error={errors.signature?.message}
        />
      )}
      {errors.signature?.message ? (
        <p className="text-xs text-destructive">{errors.signature.message}</p>
      ) : null}
    </section>
  );
};

export default ShiftAcknowledgement;
