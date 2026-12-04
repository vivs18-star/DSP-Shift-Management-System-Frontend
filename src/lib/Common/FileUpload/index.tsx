import React, { useEffect, useState } from 'react';

import {
  FILE_MAGIC_PROFILE,
  validateFileMagicBytes,
  validateFilesMagicBytes,
  type FileMagicProfile
} from '@lib/fileValidation';
import clsx from 'clsx';

import Button from '../Button';
import Icon from '../Icon';
import Image from '../Image';
import InputField from '../Input';

export interface FileItem {
  id: string;
  file?: File;
  name: string;
  url?: string;
  type: string;
  isExisting?: boolean;
}

interface FileUploadProps {
  multiple?: boolean;
  handelSubmit: (files: FileItem[]) => void;
  accept?: string;
  NumberOfFileAllowed: number;
  noLimit?: boolean;
  className?: string;
  existingFiles?: FileItem[]; // Already uploaded files
  onFileRemove?: (fileId?: string) => void; // Callback for removing existing files
  isSubmitting?: boolean;
  autoUpload?: boolean;
  onFileClick?: (file: FileItem) => void;
  canRemoveExisting?: boolean;
  disabled?: boolean;
  parentClassName?: string;
  label?: string;
  labelNote?: string;
  labelClassName?: string;
  labelNoteClassName?: string;
  /** Magic-byte profile for new file picks; defaults to documents + images. */
  magicProfile?: FileMagicProfile;
}

const FileUpload: React.FC<FileUploadProps> = ({
  multiple = true,
  handelSubmit,
  accept = '*/*',
  className,
  NumberOfFileAllowed = 2,
  noLimit = true,
  existingFiles = [],
  onFileRemove,
  isSubmitting = false,
  autoUpload = false,
  onFileClick,
  canRemoveExisting = false,
  disabled = false,
  parentClassName,
  label,
  labelNote,
  labelClassName,
  labelNoteClassName,
  magicProfile = FILE_MAGIC_PROFILE.documentsAndImages
}) => {
  const fileICON = {
    PDF: (
      <Icon
        name="filetext"
        className="size-[44px] p-2 rounded-md stroke-red-500 bg-red-500/10"
      />
    ),
    DOC: (
      <Icon
        name="filetext"
        className="size-[44px] p-2 rounded-md stroke-blue-500 bg-blue-500/10"
      />
    )
  };

  const [selectedFiles, setSelectedFiles] = useState<FileItem[]>([]);
  const [error, setError] = useState<string>('');

  // Initialize with existing files
  useEffect(() => {
    if (existingFiles.length > 0) {
      setSelectedFiles(existingFiles);
    }
  }, [existingFiles]);

  const totalFiles = selectedFiles.length;
  const newFiles = selectedFiles.filter((f) => !f.isExisting);
  const existingFilesCount = selectedFiles.filter((f) => f.isExisting).length;

  const applyValidatedFiles = async (fileArray: File[]) => {
    const currentNewFiles = newFiles.length;

    if (
      currentNewFiles + fileArray.length + existingFilesCount >
        NumberOfFileAllowed &&
      !noLimit
    ) {
      setError(`You can only upload ${NumberOfFileAllowed} files total.`);
      return;
    }

    const { accepted, rejected } = await validateFilesMagicBytes(
      fileArray,
      magicProfile
    );

    if (rejected.length > 0) {
      const first = rejected[0];
      setError(
        rejected.length === 1
          ? `${first.file.name}: ${first.message}`
          : `${rejected.length} file(s) rejected. ${first.file.name}: ${first.message}`
      );
    } else {
      setError('');
    }

    if (accepted.length === 0) return;

    const newFileItems: FileItem[] = accepted.map((file) => ({
      id: `new-${Date.now()}-${Math.random()}`,
      file,
      name: file.name,
      type: file.type,
      isExisting: false
    }));

    const updatedFiles = multiple
      ? [...selectedFiles, ...newFileItems]
      : [newFileItems[0]];

    setSelectedFiles(updatedFiles);

    if (autoUpload) {
      handelSubmit(updatedFiles);
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    void applyValidatedFiles(Array.from(files));
  };

  const handleRemove = (fileId: string) => {
    const fileToRemove = selectedFiles.find((f) => f.id === fileId);

    // Build the updated list first
    const updatedFiles = selectedFiles.filter((f) => f.id !== fileId);

    // If it's an existing file, let the parent know (e.g. backend delete)
    if (fileToRemove?.isExisting && onFileRemove && fileId) {
      onFileRemove(fileId);
    } else if (!fileToRemove?.isExisting && onFileRemove) {
      // optional callback for new-file removal
      onFileRemove();
    }

    // Update local state
    setSelectedFiles(updatedFiles);
    setError('');

    // IMPORTANT: if autoUpload is enabled, inform parent about the new list
    if (autoUpload) {
      handelSubmit(updatedFiles);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) {
      e.target.value = '';
      return;
    }
    const files = e.target.files;
    const replaceId = e.target.getAttribute('data-replace-id');

    if (replaceId && files && files.length > 0) {
      const newFile = files[0];
      void (async () => {
        const result = await validateFileMagicBytes(newFile, magicProfile);
        if (!result.ok) {
          setError(`${newFile.name}: ${result.message}`);
          e.target.removeAttribute('data-replace-id');
          e.target.value = '';
          return;
        }

        setError('');
        const newFileItem: FileItem = {
          id: `new-${Date.now()}-${Math.random()}`,
          file: newFile,
          name: newFile.name,
          type: newFile.type,
          isExisting: false
        };

        const updatedFiles = selectedFiles.map((f) =>
          f.id === replaceId ? newFileItem : f
        );

        setSelectedFiles(updatedFiles);

        if (autoUpload) {
          handelSubmit(updatedFiles);
        }

        e.target.removeAttribute('data-replace-id');
        e.target.value = '';
      })();
      return;
    }

    handleFiles(files);
    e.target.value = '';
  };
  const bytesToMB = (bytes: number) => {
    return (bytes / (1024 * 1024)).toFixed(2); // returns value in MB with 2 decimals
  };
  const getFilePreview = (fileItem: FileItem) => {
    if (fileItem.type.includes('image')) {
      const imageUrl =
        fileItem.url ||
        (fileItem.file ? URL.createObjectURL(fileItem.file) : '');
      return (
        <Image
          imgPath={imageUrl}
          alt={fileItem.name}
          imageClassName="rounded-full object-contain object-center"
          className="w-16 h-16 rounded-full bg-surface"
        />
      );
    }

    return fileItem.type.includes('pdf') ? fileICON.PDF : fileICON.DOC;
  };

  const canAddMore = totalFiles < NumberOfFileAllowed || noLimit;

  return (
    <div className={clsx('relative', parentClassName)}>
      {label && (
        <label
          className={clsx(
            'text-base text-foreground font-normal leading-5 block',
            labelClassName,
            labelNote ? 'mb-2.5' : 'mb-1.5'
          )}
        >
          {label}
        </label>
      )}
      {labelNote && (
        <span
          className={clsx(
            'text-xs text-foreground font-normal leading-4 mb-1.5 block',
            labelNoteClassName
          )}
        >
          {labelNote}
        </span>
      )}
      {(selectedFiles.length === 0 || canAddMore) && (
        <div
          className={clsx(
            'fileFieldRG',
            disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
            className
          )}
        >
          <InputField
            type="file"
            accept={accept}
            multiple={multiple}
            isDisabled={disabled}
            onChange={handleFileChange}
            inputParentClassName="static!"
            parentClassName="static!"
            inputClassName={clsx(
              'absolute! top-0 left-0 h-full! w-full!',
              disabled ? 'cursor-not-allowed!' : 'cursor-pointer!'
            )}
          />
          <div className="py-7 px-2">
            <div className="flex items-center justify-center mb-2">
              <Icon
                // name={selectedFiles.length === 0 ? 'image' : 'plus'}
                name="imagesvg"
                className="size-[50px] p-2.5 bg-success700/10 rounded-full stroke-success700"
                strokeWidth="2"
              />
            </div>
            <p className="text-[18px] font-semibold text-grey500 text-center">
              {noLimit || selectedFiles.length === 0
                ? 'Drop files here or click to upload'
                : `Add more files (${NumberOfFileAllowed - totalFiles} remaining)`}
            </p>
            <p className="text-[14px] text-grey400 text-center">
              {accept === '*/*'
                ? 'All file types supported'
                : `Accepted: ${accept}`}
            </p>
          </div>
        </div>
      )}
      {error && (
        <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
      )}
      {selectedFiles.length > 0 && (
        <div
          className={clsx(
            'flex flex-col gap-5',
            selectedFiles.length === 0 || canAddMore ? 'mt-4' : ''
          )}
        >
          {selectedFiles.map((fileItem) => (
            <div
              key={fileItem.id}
              onClick={() => onFileClick?.(fileItem)}
              className={clsx(
                'flex items-center gap-2 border border-mediumDarkBorder rounded-md py-2 px-3'
              )}
            >
              <div className="w-full flex items-center gap-2.5">
                {getFilePreview(fileItem)}
                <div className="w-full">
                  <p
                    className="text-sm font-semibold text-grey500 truncate w-full"
                    title={fileItem.name}
                  >
                    {fileItem.name}
                  </p>
                  <span className="text-xs text-grey400">
                    {bytesToMB(fileItem.file?.size as number)}mb
                  </span>
                </div>
              </div>
              {(!fileItem.isExisting || canRemoveExisting) && !disabled && (
                <Icon
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(fileItem.id);
                  }}
                  strokeWidth="2"
                  name="x"
                  className="size-[24px] rounded-full p-1 stroke-error600 bg-error600/10 shrink-0"
                />
              )}
            </div>
          ))}
        </div>
      )}
      {selectedFiles.length > 0 && !autoUpload && (
        <div className="flex justify-between items-center mt-5">
          {newFiles.length > 0 && (
            <span className="text-base text-foreground leading-5 font-semibold">
              {newFiles.length} new file{newFiles.length > 1 ? 's' : ''} ready
              to upload
            </span>
          )}
          <Button
            variant="filled"
            title="Submit"
            className="rounded-10px py-2.5! px-6!"
            type="submit"
            onClick={() => handelSubmit(selectedFiles)}
            isLoading={isSubmitting}
          />
        </div>
      )}
    </div>
  );
};

export default FileUpload;
