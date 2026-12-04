import { useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import { ShiftEvidenceNoteModal } from './ShiftEvidenceNoteModal';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

type Props = {
  disabled?: boolean;
  carePlanItems: ShiftCarePlanItemDTO[];
  onAddVoice: (file: File) => Promise<void>;
  onAddImage: (file: File) => Promise<void>;
  onAddNote: (content: string, linkedItemId?: string) => Promise<void>;
};

export function ShiftEvidenceAttachments({
  disabled,
  carePlanItems,
  onAddVoice,
  onAddImage,
  onAddNote
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const voiceInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (
    file: File | undefined,
    handler: (f: File) => Promise<void>
  ) => {
    if (!file || disabled) return;
    setUploading(true);
    try {
      await handler(file);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 bg-card border border-border p-4 sm:p-5 rounded-2xl">
      <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
        {t('newShift.evidence.attachments')}
      </h4>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          title={t('newShift.evidence.voice')}
          icon={<Icon name="mic" className="icon-wrapper w-4 h-4" />}
          isIconFirst
          isDisabled={disabled || uploading}
          onClick={() => voiceInputRef.current?.click()}
          className="rounded-xl!"
        />
        <Button
          variant="outline"
          title={t('newShift.evidence.image')}
          icon={<Icon name="upload" className="icon-wrapper w-4 h-4" />}
          isIconFirst
          isDisabled={disabled || uploading}
          onClick={() => imageInputRef.current?.click()}
          className="rounded-xl!"
        />
        <Button
          variant="outline"
          title={t('newShift.evidence.note')}
          icon={<Icon name="edit" className="icon-wrapper w-4 h-4" />}
          isIconFirst
          isDisabled={disabled || uploading}
          onClick={() => setNoteOpen(true)}
          className="rounded-xl!"
        />
      </div>
      <input
        ref={voiceInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0], onAddVoice);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/jpg"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0], onAddImage);
          e.target.value = '';
        }}
      />
      <ShiftEvidenceNoteModal
        isOpen={noteOpen}
        onClose={() => setNoteOpen(false)}
        carePlanItems={carePlanItems}
        onSubmit={onAddNote}
      />
    </div>
  );
}
