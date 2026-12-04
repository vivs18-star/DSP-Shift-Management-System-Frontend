import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

export type SpeechStatus = {
  available: boolean;
};

export type SpeechRecognizePayload = {
  audioBase64: string;
  encoding?: 'WEBM_OPUS' | 'OGG_OPUS' | 'LINEAR16';
  sampleRateHertz?: number;
  languageCode?: string;
};

export type SpeechRecognizeResult = {
  transcript: string;
  confidence?: number;
};

export class SpeechRepository extends BaseApiClient {
  private readonly basePath = '/speech';

  async getStatus(): Promise<SpeechStatus> {
    const response = await this.get<ResponseData<SpeechStatus>>(
      `${this.basePath}/status`
    );
    return response.data.data;
  }

  async recognize(
    payload: SpeechRecognizePayload
  ): Promise<SpeechRecognizeResult> {
    const response = await this.post<ResponseData<SpeechRecognizeResult>>(
      `${this.basePath}/recognize`,
      payload
    );
    return response.data.data;
  }
}

export const speechRepository = new SpeechRepository();
