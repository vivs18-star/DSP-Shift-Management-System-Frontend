import * as yup from 'yup';

export const REVIEW_DECISION_NOTES_MAX_LENGTH = 2000;

export type ReviewDecisionAction = 'approve' | 'reject' | 'assign';

/**
 * Decision notes are required when rejecting (the submitter needs a reason),
 * optional when approving or assigning; assigning requires a reviewer.
 */
export const reviewDecisionSchema = yup.object({
  action: yup
    .mixed<ReviewDecisionAction>()
    .oneOf(['approve', 'reject', 'assign'])
    .required(),
  decisionNotes: yup
    .string()
    .defined()
    .trim()
    .max(
      REVIEW_DECISION_NOTES_MAX_LENGTH,
      `Decision notes must be at most ${REVIEW_DECISION_NOTES_MAX_LENGTH} characters`
    )
    .when('action', {
      is: 'reject',
      then: (schema) =>
        schema.required('Decision notes are required when rejecting'),
      otherwise: (schema) => schema
    }),
  assigneeUserId: yup
    .string()
    .defined()
    .when('action', {
      is: 'assign',
      then: (schema) => schema.required('Select a reviewer to assign'),
      otherwise: (schema) => schema
    })
});

export type ReviewDecisionSchemaType = yup.InferType<
  typeof reviewDecisionSchema
>;
