import * as yup from 'yup';

export const CreateChatSchema = yup.object({
  title: yup.string().optional(),
  message: yup.string().trim().required('First message is required')
});
