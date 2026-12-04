import * as yup from 'yup';

/**
 * Mirrors `PortalRegisterDto` password rules in UnityDspAPI (same regex, so
 * the UI never rejects a password the API would accept).
 */
export const PORTAL_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]/;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const developerLoginSchema = yup.object({
  email: yup
    .string()
    .trim()
    .email('Enter a valid email')
    .required('Email is required'),
  password: yup.string().max(128).required('Password is required')
});

export type DeveloperLoginValues = yup.InferType<typeof developerLoginSchema>;

export const developerRegisterSchema = yup.object({
  firstName: yup.string().trim().max(100).optional(),
  lastName: yup.string().trim().max(100).optional(),
  email: yup
    .string()
    .trim()
    .email('Enter a valid email')
    .max(255)
    .required('Email is required'),
  orgId: yup
    .string()
    .trim()
    .matches(UUID_REGEX, 'Enter the organization ID you were given')
    .required('Organization ID is required'),
  password: yup
    .string()
    .min(12, 'Password must be at least 12 characters long')
    .max(128, 'Password must be at most 128 characters long')
    .matches(
      PORTAL_PASSWORD_REGEX,
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@#$!%*?&)'
    )
    .required('Password is required'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords do not match')
    .required('Confirm your password')
});

export type DeveloperRegisterValues = yup.InferType<
  typeof developerRegisterSchema
>;
