import { useMutation } from '@api/index';
import { visitRepository } from '@api/repositories';
import { BlurBlankDetectResponseDTO } from '@api/types/imageValidation.dto';

export const useBlurBlankDetect = () =>
  useMutation({
    mutationKey: ['blur-blank-detect'],
    mutationFn: async (imageBase64: string) => {
      const response = await visitRepository.blurBlankDetect(imageBase64);
      return response.data as BlurBlankDetectResponseDTO;
    },
    showToast: false
  });
