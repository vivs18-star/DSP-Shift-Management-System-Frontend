import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type { PreferredLanguage } from '@/constants/preferredLanguage';

export type TrainingTtsGender = 'female' | 'male';
export type TrainingTtsLanguage = PreferredLanguage;

export type TrainingTtsAudio = {
  audioContent: string;
  mimeType: string;
  voice: string;
};

class TrainingTtsRepository extends BaseApiClient {
  constructor() {
    super();
  }

  async synthesize(data: {
    text: string;
    gender: TrainingTtsGender;
    language: TrainingTtsLanguage;
  }): Promise<TrainingTtsAudio> {
    const response = await this.post<ResponseData<TrainingTtsAudio>>(
      '/training/tts',
      data
    );
    return response.data.data;
  }
}

export const trainingTtsRepository = new TrainingTtsRepository();
