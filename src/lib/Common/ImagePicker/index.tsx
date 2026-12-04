import React, { useRef, useState, useEffect, useMemo } from 'react';

import { getFilePaths, normalizeFilePathsArray } from '@helper/filePath';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import { ImageItem } from '@/types';

import Button from '../Button';
import Icon from '../Icon';

import {
  isCameraPermissionDeniedError,
  isCameraUnavailableError,
  queryCameraPermissionState,
  requestCameraStream,
  type CameraPermissionState
} from './cameraPermission';

interface ImagePickerProps {
  label?: string;
  error?: string;
  filePaths?: string[] | string | null | undefined;
  value?: ImageItem[] | null;
  onChange: (files: string[] | ImageItem[], newImageChange: boolean) => void;
  parentClassName?: string;
  labelClassName?: string;
  /** ImageItem.key values that failed blur detection */
  blurryImageKeys?: ReadonlySet<string> | readonly string[];
  blurWarningMessage?: string;
}

export const ImagePicker: React.FC<ImagePickerProps> = ({
  label,
  error,
  filePaths,
  value,
  onChange,
  parentClassName,
  labelClassName,
  blurryImageKeys,
  blurWarningMessage
}) => {
  const { t } = useTranslation('common');
  const blurryKeySet = useMemo(
    () => new Set(blurryImageKeys ?? []),
    [blurryImageKeys]
  );
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isRequestingCamera, setIsRequestingCamera] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [permissionState, setPermissionState] =
    useState<CameraPermissionState>('unknown');

  // Sync preview URLs with value prop
  useEffect(() => {
    // Revoke old URLs to avoid memory leaks
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (value && value.length > 0) {
      const newUrls = value.map((item) => URL.createObjectURL(item.file));
      setPreviewUrls(newUrls);

      // Cleanup function for these specific URLs when value changes
      return () => {
        newUrls.forEach((url) => URL.revokeObjectURL(url));
      };
    } else {
      setPreviewUrls([]);
    }
  }, [value]);

  const previewOldUrls = normalizeFilePathsArray(filePaths);

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // If the user flips Camera to Allow in the address bar while guidance is
  // visible, clear the blocked panel so the next tap can open the camera.
  useEffect(() => {
    if (!cameraBlocked) return;
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }

    let cancelled = false;
    let status: PermissionStatus | null = null;

    const onChange = () => {
      if (cancelled || !status) return;
      const next =
        status.state === 'granted' ||
        status.state === 'prompt' ||
        status.state === 'denied'
          ? status.state
          : 'unknown';
      setPermissionState(next);
      if (next === 'granted' || next === 'prompt') {
        setCameraBlocked(false);
      }
    };

    void navigator.permissions
      .query({ name: 'camera' as PermissionName })
      .then((result) => {
        if (cancelled) return;
        status = result;
        status.addEventListener('change', onChange);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      status?.removeEventListener('change', onChange);
    };
  }, [cameraBlocked]);

  const showCameraBlockedGuidance = async () => {
    const state = await queryCameraPermissionState();
    setPermissionState(state);
    setCameraBlocked(true);
    showToast(
      t('imagePicker.cameraBlockedToast', {
        defaultValue:
          'Camera is blocked for this site. Use the lock/camera icon in the address bar to Allow camera, then try again.'
      }),
      'ERROR'
    );
  };

  const startCamera = async () => {
    if (isRequestingCamera) return;
    setIsRequestingCamera(true);
    setCameraBlocked(false);

    try {
      // Call getUserMedia immediately from the tap so browsers that still can
      // prompt will show Allow / Don’t allow (do not await Permissions API first).
      const mediaStream = await requestCameraStream();
      setStream(mediaStream);
      setIsCameraOpen(true);
      setPermissionState('granted');
    } catch (err) {
      if (isCameraPermissionDeniedError(err)) {
        await showCameraBlockedGuidance();
      } else if (isCameraUnavailableError(err)) {
        showToast(
          t('imagePicker.cameraUnavailable', {
            defaultValue:
              'No camera was found on this device. You can still upload a photo from your gallery if available.'
          }),
          'ERROR'
        );
      } else {
        showToast(
          t('imagePicker.cameraAccessFailed', {
            defaultValue:
              'Could not access camera. Please allow camera permissions in your browser or device settings, then try again.'
          }),
          'ERROR'
        );
      }
    } finally {
      setIsRequestingCamera(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const file = new File([blob], `capture-${Date.now()}.jpg`, {
                type: 'image/jpeg'
              });

              const newItem: ImageItem = {
                key: crypto.randomUUID(),
                isNew: true,
                file: file
              };

              const updatedValue = value ? [...value, newItem] : [newItem];
              onChange(updatedValue, true);
              stopCamera();
            }
          },
          'image/jpeg',
          0.8
        );
      }
    }
  };

  const handleRemove = (index: number, newImage: boolean) => {
    if (galleryInputRef.current) galleryInputRef.current.value = '';

    if (newImage) {
      if (value) {
        const updatedValue = value.filter((_, i) => i !== index);
        onChange(updatedValue, true);
      }
    } else {
      const updatedFilePaths = previewOldUrls.filter((_, i) => i !== index);
      onChange(updatedFilePaths, false);
    }
  };

  // Attach stream to video element when it becomes available
  useEffect(() => {
    if (isCameraOpen && videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => undefined);
    }
  }, [isCameraOpen, stream]);

  const renderPreviewTile = (
    key: string,
    imgPath: string,
    alt: string,
    onRemove: (e: React.MouseEvent) => void,
    isBlurry: boolean
  ) => (
    <div
      key={key}
      className="relative aspect-square overflow-hidden rounded-14px border border-border"
    >
      <img
        src={imgPath}
        alt={alt}
        className="absolute inset-0 block h-full! w-full! object-cover object-center"
      />
      {isBlurry && blurWarningMessage ? (
        <div
          className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-2 px-2.5 py-2 bg-black/25 backdrop-blur-xl backdrop-saturate-150"
          role="status"
          aria-live="polite"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 shadow-sm">
            <Icon
              name="alerttriangle"
              className="icon-wrapper h-3 w-3 text-white"
            />
          </span>
          <p className="min-w-0 flex-1 text-[10px] font-medium leading-snug text-white drop-shadow-sm line-clamp-2 sm:text-xs">
            {blurWarningMessage}
          </p>
        </div>
      ) : null}
      <Button
        variant="danger"
        icon={<Icon name="close" className="icon-wrapper w-4 h-4" />}
        onClick={onRemove}
        className="rounded-full backdrop-blur-sm p-1!"
        parentClassName="absolute! top-2 right-2 z-20"
      />
    </div>
  );

  return (
    <div className={clsx('flex flex-col gap-2', parentClassName)}>
      {label && (
        <label
          className={clsx(
            'text-muted-foreground text-sm font-medium block leading-5',
            labelClassName
          )}
        >
          {label}
        </label>
      )}
      {/* Hidden Canvas for Capture image */}
      <canvas ref={canvasRef} className="hidden" />
      <div className="flex flex-col gap-5">
        <div className="border-2 border-dashed border-border hover:border-primary bg-muted rounded-14px px-5 py-10 cursor-pointer transition-colors relative overflow-hidden">
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={isRequestingCamera}
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-14px transition-all disabled:cursor-wait disabled:opacity-70"
          >
            <Icon
              name="camara"
              className="icon-wrapper w-12 h-12 text-muted-foreground"
            />
            <div className="flex flex-col gap-1 items-center">
              <p className="text-base font-normal leading-6 text-muted-foreground text-center">
                {isRequestingCamera
                  ? t('imagePicker.requestingCamera', {
                      defaultValue: 'Requesting camera access…'
                    })
                  : t('imagePicker.clickToAddPhoto', {
                      defaultValue: 'Click to add photo'
                    })}
              </p>
              <p className="text-sm leading-5 font-normal text-muted-foreground/60">
                {t('imagePicker.photoHint', {
                  defaultValue: 'Exterior or visit artifact • JPG / PNG'
                })}
              </p>
            </div>
          </button>
        </div>

        {cameraBlocked ? (
          <div
            className="space-y-3 rounded-xl border border-border bg-muted/40 p-4"
            role="status"
            aria-live="polite"
          >
            <p className="text-sm font-medium text-foreground">
              {t('imagePicker.cameraBlocked', {
                defaultValue:
                  'Camera is blocked for this site in your browser. Sites cannot turn it back on for you.'
              })}
            </p>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t('imagePicker.cameraBlockedStepsTitle', {
                defaultValue: 'Turn it back on:'
              })}
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>
                {t('imagePicker.cameraBlockedStep1', {
                  defaultValue:
                    'Click the camera or lock icon in the address bar (near the URL).'
                })}
              </li>
              <li>
                {t('imagePicker.cameraBlockedStep2', {
                  defaultValue: 'Set Camera to Allow for this site.'
                })}
              </li>
              <li>
                {t('imagePicker.cameraBlockedStep3', {
                  defaultValue:
                    "Return here and tap “I've allowed it — Try again”."
                })}
              </li>
            </ol>
            {permissionState === 'denied' ? (
              <p className="text-xs text-muted-foreground">
                {t('imagePicker.cameraBlockedStillDenied', {
                  defaultValue:
                    'Camera is still blocked. After allowing it in the address bar or device settings, try again.'
                })}
              </p>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="outline"
                title={t('buttons.cancel', { defaultValue: 'Cancel' })}
                onClick={() => setCameraBlocked(false)}
                parentClassName="flex-1"
                className="w-full"
              />
              <Button
                variant="filled"
                title={t('imagePicker.tryAgainAfterAllow', {
                  defaultValue: "I've allowed it — Try again"
                })}
                isLoading={isRequestingCamera}
                onClick={() => void startCamera()}
                parentClassName="flex-1"
                className="w-full"
              />
            </div>
          </div>
        ) : null}

        {(previewUrls.length > 0 || previewOldUrls.length > 0) && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
            {previewOldUrls.map((url, index) =>
              renderPreviewTile(
                url,
                getFilePaths(url),
                `Preview ${index + 1}`,
                (e) => {
                  e.stopPropagation();
                  handleRemove(index, false);
                },
                false
              )
            )}
            {previewUrls.map((url, index) => {
              const imageKey = value?.[index]?.key;
              const isBlurry =
                Boolean(imageKey) && blurryKeySet.has(imageKey as string);

              return renderPreviewTile(
                imageKey ?? url,
                url,
                `Preview ${index + 1}`,
                (e) => {
                  e.stopPropagation();
                  handleRemove(index, true);
                },
                isBlurry
              );
            })}
          </div>
        )}
      </div>
      {/* Full Screen Camera Modal */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-[100] bg-black">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            autoPlay
            playsInline
            muted
          />
          <Button
            variant="none"
            icon={
              <Icon
                name="close"
                className="icon-wrapper w-5 sm:w-6 h-5 sm:h-6"
              />
            }
            onClick={stopCamera}
            className="rounded-full backdrop-blur-sm p-2! sm:p-3! bg-white text-primary"
            parentClassName="absolute! top-2.5 sm:top-5 right-2.5 sm:right-5"
          />
          <Button
            variant="none"
            onClick={capturePhoto}
            className="rounded-full backdrop-blur-sm p-0! w-20 h-20 border-4 border-white"
            parentClassName="absolute! bottom-5 left-2/4 -translate-x-2/4"
          >
            <div className="w-16 h-16 bg-white rounded-full" />
          </Button>
        </div>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
};
