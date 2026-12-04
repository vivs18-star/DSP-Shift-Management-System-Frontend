import { careCoordinatorRepository } from '@api/repositories/careCoordinator';
import { patientRepository } from '@api/repositories/patient';
import { userRepository } from '@api/repositories/user';
import { isAxiosError } from 'axios';

import { showToast } from '@/helper';

export const USER_PHONE_DUPLICATE_MESSAGE =
  'This phone number is already assigned to another user';

export const CLIENT_PHONE_DUPLICATE_MESSAGE =
  'This phone number is already assigned to another client';

export const CARE_COORDINATOR_PHONE_DUPLICATE_MESSAGE =
  'This phone number is already assigned to another care coordinator';

/** @deprecated Use USER_PHONE_DUPLICATE_MESSAGE */
export const DSP_PHONE_DUPLICATE_MESSAGE = USER_PHONE_DUPLICATE_MESSAGE;

function toPhoneString(phone: unknown): string {
  if (phone == null) {
    return '';
  }
  if (typeof phone === 'string') {
    return phone.trim();
  }
  return String(phone).trim();
}

function isBlankPhone(phone: unknown): boolean {
  return toPhoneString(phone) === '';
}

const DEBOUNCE_MS = 400;
const pendingChecks = new Map<string, NodeJS.Timeout>();

async function debounceCheck(cacheKey: string): Promise<void> {
  if (pendingChecks.has(cacheKey)) {
    clearTimeout(pendingChecks.get(cacheKey)!);
    pendingChecks.delete(cacheKey);
  }

  await new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, DEBOUNCE_MS);
    pendingChecks.set(cacheKey, timeout);
  });
  pendingChecks.delete(cacheKey);
}

async function runAvailabilityCheck(
  cacheKey: string,
  check: () => Promise<boolean>
): Promise<boolean> {
  if (!cacheKey) {
    return true;
  }

  await debounceCheck(cacheKey);

  try {
    return await check();
  } catch (error) {
    console.warn('Phone availability check failed:', error);
    return true;
  }
}

export async function isUserPhoneAvailable(
  phone: unknown,
  options?: { excludeUserId?: string }
): Promise<boolean> {
  if (isBlankPhone(phone)) {
    return true;
  }

  const normalizedPhone = toPhoneString(phone);
  const cacheKey = `user:${normalizedPhone}_${options?.excludeUserId ?? ''}`;
  return runAvailabilityCheck(cacheKey, async () => {
    const response = await userRepository.checkUserPhoneAvailable(
      normalizedPhone,
      options?.excludeUserId
    );
    return response.data?.available ?? true;
  });
}

export async function isClientPhoneAvailable(
  phone: unknown,
  options?: { excludeClientId?: string }
): Promise<boolean> {
  if (isBlankPhone(phone)) {
    return true;
  }

  const normalizedPhone = toPhoneString(phone);
  const cacheKey = `client:${normalizedPhone}_${options?.excludeClientId ?? ''}`;
  return runAvailabilityCheck(cacheKey, async () => {
    const response = await patientRepository.checkClientPhoneAvailable(
      normalizedPhone,
      options?.excludeClientId
    );
    return response.data?.available ?? true;
  });
}

export async function isCareCoordinatorPhoneAvailable(
  phone: unknown,
  options?: { excludeCareCoordinatorId?: string }
): Promise<boolean> {
  if (isBlankPhone(phone)) {
    return true;
  }

  const normalizedPhone = toPhoneString(phone);
  const cacheKey = `cc:${normalizedPhone}_${options?.excludeCareCoordinatorId ?? ''}`;
  return runAvailabilityCheck(cacheKey, async () => {
    const response =
      await careCoordinatorRepository.checkCareCoordinatorPhoneAvailable(
        normalizedPhone,
        options?.excludeCareCoordinatorId
      );
    return response.data?.available ?? true;
  });
}

/** @deprecated Use isUserPhoneAvailable */
export const isDspPhoneAvailable = isUserPhoneAvailable;

type ExcludeIdOption = string | (() => string | undefined) | undefined;

function resolveExcludeId(value: ExcludeIdOption): string | undefined {
  return typeof value === 'function' ? value() : value;
}

export function uniqueUserPhoneYupTest(options?: {
  excludeUserId?: ExcludeIdOption;
}) {
  // yup invokes test functions as (value, context) — taking the context first
  // meant the availability check received the TestContext instead of the phone.
  return async function uniqueUserPhone(value: unknown) {
    return isUserPhoneAvailable(value, {
      excludeUserId: resolveExcludeId(options?.excludeUserId)
    });
  };
}

export function uniqueClientPhoneYupTest(options?: {
  excludeClientId?: ExcludeIdOption;
}) {
  return async function uniqueClientPhone(value: unknown) {
    return isClientPhoneAvailable(value, {
      excludeClientId: resolveExcludeId(options?.excludeClientId)
    });
  };
}

export function uniqueCareCoordinatorPhoneYupTest(options?: {
  excludeCareCoordinatorId?: ExcludeIdOption;
}) {
  return async function uniqueCareCoordinatorPhone(value: unknown) {
    return isCareCoordinatorPhoneAvailable(value, {
      excludeCareCoordinatorId: resolveExcludeId(
        options?.excludeCareCoordinatorId
      )
    });
  };
}

/** @deprecated Use uniqueUserPhoneYupTest */
export function uniqueDspPhoneYupTest(options?: {
  excludeUserId?: ExcludeIdOption;
  roleField?: string;
  dspRoleValue?: string;
  onlyWhenRolePresent?: boolean;
}) {
  return uniqueUserPhoneYupTest({ excludeUserId: options?.excludeUserId });
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong'
): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallback;
}

export function isEntityPhoneDuplicateMessage(message: string): boolean {
  return /phone number is already assigned to another/i.test(message);
}

type PhoneFieldSetError = (
  name: 'phone',
  error: { type: string; message: string }
) => void;

export function handleEntityPhoneSubmitError(
  error: unknown,
  setFieldError?: PhoneFieldSetError,
  options?: { showToast?: boolean }
): string {
  const message = getApiErrorMessage(error);

  if (setFieldError && isEntityPhoneDuplicateMessage(message)) {
    setFieldError('phone', { type: 'server', message });
  }

  if (options?.showToast !== false) {
    showToast(message, 'ERROR');
  }

  return message;
}
