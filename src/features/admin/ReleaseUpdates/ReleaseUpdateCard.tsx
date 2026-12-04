import { useRef, useState } from 'react';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import MarkdownText from '@lib/Common/MarkdownText';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import clsx from 'clsx';
import {
  Controller,
  useWatch,
  type Control,
  type UseFormRegister,
  type UseFormSetValue
} from 'react-hook-form';

import type {
  ReleaseUpdateSchemaType,
  ReleaseVideoSource
} from '@/schema/releaseUpdateSchema';

export type ReleaseUpdateItemErrors = {
  title?: { message?: string };
  summary?: { message?: string };
  category?: { message?: string };
  module?: { message?: string };
  videoSource?: { message?: string };
  videoUrl?: { message?: string };
  embedCode?: { message?: string };
  docsUrl?: { message?: string };
};

const CATEGORY_OPTIONS: OptionTypeGlobal[] = [
  { label: 'New Feature', value: 'New Feature' },
  { label: 'Enhancement', value: 'Enhancement' },
  { label: 'Bug Fix', value: 'Bug Fix' },
  { label: 'Important Update', value: 'Important Update' }
];

const VIDEO_SOURCE_OPTIONS: Array<{
  value: ReleaseVideoSource;
  label: string;
}> = [
  { value: 'none', label: 'No video' },
  { value: 'url', label: 'Public URL' },
  { value: 'embed', label: 'Embed code' },
  { value: 'upload', label: 'Upload file' }
];

const CATEGORY_PILL_CLASS: Record<string, string> = {
  'New Feature':
    'bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30',
  Enhancement:
    'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30',
  'Bug Fix':
    'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
  'Important Update':
    'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30'
};

type Props = {
  fieldId: string;
  index: number;
  isExpanded: boolean;
  canRemove: boolean;
  isPending: boolean;
  register: UseFormRegister<ReleaseUpdateSchemaType>;
  control: Control<ReleaseUpdateSchemaType>;
  setValue: UseFormSetValue<ReleaseUpdateSchemaType>;
  itemErrors?: ReleaseUpdateItemErrors;
  selectedVideo?: File;
  hasExistingUpload: boolean;
  existingVideoName?: string | null;
  existingVideoByteSize?: number | null;
  existingUpdateId?: string;
  onToggle: () => void;
  onRemove: () => void;
  onPickVideo: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onDiscardSelectedVideo: () => void;
  onRemoveExistingVideo: (updateId: string) => void;
  /** Opens the learner preview (What's New rows + video) for this update. */
  onPreview?: () => void;
};

const ReleaseUpdateCard: React.FC<Props> = ({
  fieldId,
  index,
  isExpanded,
  canRemove,
  isPending,
  register,
  control,
  setValue,
  itemErrors,
  selectedVideo,
  hasExistingUpload,
  existingVideoName,
  existingVideoByteSize,
  existingUpdateId,
  onToggle,
  onRemove,
  onPickVideo,
  onDiscardSelectedVideo,
  onRemoveExistingVideo,
  onPreview
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: fieldId, disabled: isPending });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPreview, setShowPreview] = useState(false);

  const values = useWatch({ control, name: `updates.${index}` });
  const hasError = Boolean(itemErrors && Object.keys(itemErrors).length > 0);
  const title = values?.title?.trim();
  const category = values?.category ?? 'New Feature';
  const moduleName = values?.module?.trim();
  const summaryValue = values?.summary ?? '';
  const videoSource = (values?.videoSource ?? 'none') as ReleaseVideoSource;
  const hasVideo =
    videoSource === 'upload'
      ? Boolean(selectedVideo || hasExistingUpload)
      : videoSource === 'url'
        ? Boolean(values?.videoUrl?.trim())
        : videoSource === 'embed'
          ? Boolean(values?.embedCode?.trim())
          : false;
  const hasDocs = Boolean(values?.docsUrl?.trim());

  const handleVideoSourceChange = (next: ReleaseVideoSource) => {
    if (next === videoSource) return;

    setValue(`updates.${index}.videoSource`, next, {
      shouldDirty: true,
      shouldValidate: true
    });

    if (next !== 'url') {
      setValue(`updates.${index}.videoUrl`, '', {
        shouldDirty: true,
        shouldValidate: true
      });
    }
    if (next !== 'embed') {
      setValue(`updates.${index}.embedCode`, '', {
        shouldDirty: true,
        shouldValidate: true
      });
    }
    if (next !== 'upload') {
      onDiscardSelectedVideo();
      if (existingUpdateId && hasExistingUpload) {
        onRemoveExistingVideo(existingUpdateId);
      }
    }
  };

  return (
    <section
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 20 : undefined
      }}
      className={clsx(
        'group rounded-xl border bg-card transition-shadow',
        isDragging
          ? 'border-primary opacity-90 shadow-lg'
          : hasError
            ? 'border-red-400/60'
            : 'border-border'
      )}
    >
      <div className="flex items-start gap-2 p-3 sm:items-center">
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          role="button"
          aria-label={`Reorder update ${index + 1}`}
          title="Drag to reorder"
          className={clsx(
            'flex min-h-9 min-w-9 shrink-0 touch-none select-none items-center justify-center rounded-lg',
            isPending
              ? 'cursor-not-allowed opacity-40'
              : 'cursor-grab opacity-60 hover:bg-muted hover:opacity-100 active:cursor-grabbing'
          )}
        >
          <div className="flex flex-col gap-[3px]">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex gap-[3px]">
                <span className="size-1.5 rounded-full bg-muted-foreground/70" />
                <span className="size-1.5 rounded-full bg-muted-foreground/70" />
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1 text-left"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={clsx(
                  'truncate text-sm font-semibold',
                  title ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {title || 'Untitled update'}
              </span>
              <span
                className={clsx(
                  'shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium',
                  CATEGORY_PILL_CLASS[category] ??
                    'border-border bg-muted text-muted-foreground'
                )}
              >
                {category}
              </span>
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {moduleName ? (
                <span className="truncate">{moduleName}</span>
              ) : null}
              {hasVideo ? <span>Video</span> : null}
              {hasDocs ? <span>Docs</span> : null}
              {hasError ? (
                <span className="font-medium text-red-500">
                  Needs attention
                </span>
              ) : null}
            </span>
          </span>
          <Icon
            name="chevronDown"
            strokeWidth="2"
            className={clsx(
              'size-4 shrink-0 stroke-current text-muted-foreground transition-transform',
              isExpanded && 'rotate-180'
            )}
          />
        </button>

        {onPreview ? (
          <button
            type="button"
            aria-label={`Preview update ${index + 1} as users see it`}
            title="Preview as users see it"
            disabled={isPending}
            onClick={onPreview}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="eye" className="size-4" />
          </button>
        ) : null}

        <button
          type="button"
          aria-label={`Remove update ${index + 1}`}
          disabled={!canRemove || isPending}
          onClick={onRemove}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-red-500 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="delete" className="size-4" />
        </button>
      </div>

      {isExpanded ? (
        <div className="border-t border-border p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              type="text"
              label="Update title"
              isRequired
              register={register}
              name={`updates.${index}.title`}
              error={itemErrors?.title?.message}
            />
            <InputField
              type="text"
              label="Module / feature"
              placeholder="Billing"
              register={register}
              name={`updates.${index}.module`}
              error={itemErrors?.module?.message}
            />
            <Controller
              name={`updates.${index}.category`}
              control={control}
              render={({ field: categoryField }) => (
                <Select
                  label="Category"
                  isRequired
                  options={CATEGORY_OPTIONS}
                  value={CATEGORY_OPTIONS.find(
                    (option) => option.value === categoryField.value
                  )}
                  onChange={(option) =>
                    categoryField.onChange(
                      (option as OptionTypeGlobal | null)?.value
                    )
                  }
                  error={itemErrors?.category?.message}
                  parentClassName="!gap-0"
                />
              )}
            />
            <InputField
              type="url"
              label="Documentation URL"
              placeholder="https://..."
              register={register}
              name={`updates.${index}.docsUrl`}
              error={itemErrors?.docsUrl?.message}
            />
            <div className="sm:col-span-2">
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  Description supports markdown: <code>**bold**</code>,{' '}
                  <code>- list</code>, <code>[link](https://…)</code>.
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview((current) => !current)}
                  className="shrink-0 text-xs font-semibold text-primary underline-offset-2 hover:underline"
                >
                  {showPreview ? 'Hide preview' : 'Preview'}
                </button>
              </div>
              <TextArea
                label="Description"
                isRequired
                rows={4}
                register={register}
                name={`updates.${index}.summary`}
                error={itemErrors?.summary?.message}
              />
              {showPreview ? (
                <div className="mt-2 rounded-xl border border-border bg-muted/20 p-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Preview
                  </p>
                  {summaryValue.trim() ? (
                    <div className="text-sm text-muted-foreground">
                      <MarkdownText content={summaryValue} />
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Nothing to preview yet.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <p className="mb-2 text-sm font-medium text-muted-foreground">
                Video source
              </p>
              <div
                role="radiogroup"
                aria-label={`Video source for update ${index + 1}`}
                className="flex flex-wrap gap-2"
              >
                {VIDEO_SOURCE_OPTIONS.map((option) => {
                  const selected = videoSource === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isPending}
                      onClick={() => handleVideoSourceChange(option.value)}
                      className={clsx(
                        'rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                        selected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-foreground hover:bg-muted'
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {itemErrors?.videoSource?.message ? (
                <p className="mt-1 text-xs text-red-500">
                  {itemErrors.videoSource.message}
                </p>
              ) : null}
            </div>

            {videoSource === 'url' ? (
              <InputField
                type="url"
                label="Public video URL"
                placeholder="https://..."
                isRequired
                register={register}
                name={`updates.${index}.videoUrl`}
                error={itemErrors?.videoUrl?.message}
                parentClassName="sm:col-span-2"
              />
            ) : null}

            {videoSource === 'embed' ? (
              <div className="sm:col-span-2">
                <TextArea
                  label="Embed code"
                  placeholder={
                    '<iframe src="https://www.youtube.com/embed/…"></iframe>'
                  }
                  isRequired
                  rows={3}
                  register={register}
                  name={`updates.${index}.embedCode`}
                  error={itemErrors?.embedCode?.message}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Paste an embed URL or iframe code from a trusted provider
                  (YouTube, Vimeo, or Scribe). Custom HTML and other providers
                  are not accepted.
                </p>
              </div>
            ) : null}

            {videoSource === 'upload' ? (
              <div className="rounded-xl border border-border bg-muted/20 p-4 sm:col-span-2">
                <label className="mb-2 block text-sm font-medium text-muted-foreground">
                  Upload walkthrough video
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {/* The input stays `display: none` rather than visually hidden:
                      a focusable input inside the scrollable modal body gets
                      scrolled into view when the OS file dialog returns focus,
                      which yanks the dialog back to the top. */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    disabled={isPending}
                    onChange={onPickVideo}
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Choose video
                  </button>
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {selectedVideo?.name ??
                      (hasExistingUpload
                        ? existingVideoName || 'Uploaded video'
                        : 'MP4, WebM, or MOV; max 50 MB')}
                  </span>
                  {selectedVideo ? (
                    <button
                      type="button"
                      onClick={onDiscardSelectedVideo}
                      disabled={isPending}
                      className="text-sm font-semibold text-red-500 disabled:opacity-40"
                    >
                      Remove selected
                    </button>
                  ) : hasExistingUpload && existingUpdateId ? (
                    <button
                      type="button"
                      onClick={() => onRemoveExistingVideo(existingUpdateId)}
                      disabled={isPending}
                      className="text-sm font-semibold text-red-500 disabled:opacity-40"
                    >
                      Remove uploaded
                    </button>
                  ) : null}
                </div>
                {hasExistingUpload && existingVideoByteSize ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {(existingVideoByteSize / 1024 / 1024).toFixed(1)} MB
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default ReleaseUpdateCard;
