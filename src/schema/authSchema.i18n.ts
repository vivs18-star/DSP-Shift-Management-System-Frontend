import { validationRules } from '@helper/validation';
import * as yup from 'yup';

import { validationMsg, type ValidationT } from '@/i18n/validationHelpers';

export const createLoginSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  const email = v.fields.email();
  const password = v.fields.password();

  return yup.object({
    // The sign-in field takes an email *or* a client name ("Email / Client
    // Name"), so it is only required here, not format-checked: an address or
    // name that does not exist is refused by `POST /auth/login`, and that
    // refusal is shown above the form instead of an "Invalid Email address"
    // hint that blocks the attempt before it is ever sent (#1091).
    email: validationRules.string({
      fieldName: email,
      isRequired: true,
      isTrim: true,
      requiredMessage: v.required(email)
    }),
    password: validationRules
      .string({
        fieldName: password,
        isRequired: true,
        isTrim: true,
        requiredMessage: v.required(password)
      })
      .min(8, v.minLength(password, 8)),
    rememberMe: yup.boolean().default(false)
  });
};

export type LoginSchemaType = yup.InferType<
  ReturnType<typeof createLoginSchema>
>;

const passwordFieldSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  const password = v.fields.password();

  return validationRules
    .string({
      fieldName: password,
      isRequired: true,
      isTrim: true,
      requiredMessage: v.passwordRequired()
    })
    .defined()
    .required(v.passwordRequired())
    .min(8, v.minLength(password, 8))
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]/,
      v.passwordComplexity()
    );
};

const confirmPasswordFieldSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  const confirmPassword = v.fields.confirmPassword();

  return validationRules
    .string({
      fieldName: confirmPassword,
      isRequired: true,
      isTrim: true,
      requiredMessage: v.confirmPassword()
    })
    .defined()
    .required(v.confirmPassword())
    .oneOf([yup.ref('password')], v.passwordsMustMatch());
};

export const createResetPasswordSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  return yup.object({
    password: passwordFieldSchema(t).required(v.newPasswordRequired()),
    confirmPassword: confirmPasswordFieldSchema(t)
  });
};

export type ResetPasswordType = yup.InferType<
  ReturnType<typeof createResetPasswordSchema>
>;

export const createChangeOwnPasswordSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  const currentPassword = v.fields.currentPassword();

  return yup.object({
    currentPassword: validationRules.string({
      fieldName: currentPassword,
      isRequired: true,
      isTrim: false,
      requiredMessage: v.required(currentPassword)
    }),
    password: passwordFieldSchema(t)
      .required(v.newPasswordRequired())
      .notOneOf([yup.ref('currentPassword')], v.passwordDifferent()),
    confirmPassword: confirmPasswordFieldSchema(t)
  });
};

export type ChangeOwnPasswordType = yup.InferType<
  ReturnType<typeof createChangeOwnPasswordSchema>
>;

export const createSetPasswordSchema = (t: ValidationT) =>
  yup.object({
    password: passwordFieldSchema(t),
    confirmPassword: confirmPasswordFieldSchema(t)
  });

export type SetPasswordType = yup.InferType<
  ReturnType<typeof createSetPasswordSchema>
>;

export const createForgetPasswordSchema = (t: ValidationT) => {
  const v = validationMsg(t);
  const email = v.fields.email();

  return yup.object({
    email: validationRules.email({
      fieldName: email,
      isRequired: true,
      requiredMessage: v.required(email)
    })
  });
};

export type ForgetPasswordType = yup.InferType<
  ReturnType<typeof createForgetPasswordSchema>
>;
