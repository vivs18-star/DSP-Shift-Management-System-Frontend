import * as yup from 'yup';

export const CarePlanRenewalSchema = yup.object().shape({
  carePlanRenewalEnabled: yup.boolean().required(),
  carePlanRenewalDays: yup
    .number()
    .transform((value, originalValue) =>
      originalValue === '' || originalValue === null ? undefined : value
    )
    .when('carePlanRenewalEnabled', {
      is: true,
      then: (schema) =>
        schema
          .typeError('Enter a numeric value')
          .required('Renewal period is required when enabled')
          .positive('Days must be greater than 0')
          .integer('Decimals are not allowed'),
      otherwise: (schema) =>
        schema
          .optional()
          .nullable()
          .positive('Days must be greater than 0')
          .integer('Decimals are not allowed')
    }),
  carePlanRenewalCheckTime: yup.string().when('carePlanRenewalEnabled', {
    is: true,
    then: (schema) =>
      schema
        .required('Daily check time is required when enabled')
        .matches(/^([01]?\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format (e.g. 09:00)'),
    otherwise: (schema) => schema.optional().nullable()
  })
});

export type CarePlanRenewalSchemaType = yup.InferType<
  typeof CarePlanRenewalSchema
>;
