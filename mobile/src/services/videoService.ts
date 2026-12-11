import { request, API_URL } from './api';

export interface TranslatedRecipe {
  title: string;
  description: string;
  steps: string[];
}

export interface TTSResponse {
  audio_base64: string;
  media_type: string;
  size_bytes: number;
}

export const videoService = {
  translate(title: string, description: string, steps: string[]): Promise<TranslatedRecipe> {
    return request<TranslatedRecipe>('/video/translate', {
      method: 'POST',
      body: {
        title,
        description,
        steps,
        target_language: 'hi',
      },
    });
  },

  getSpeechAudio(text: string, voiceId?: string): Promise<TTSResponse> {
    return request<TTSResponse>('/video/tts', {
      method: 'POST',
      body: {
        text,
        voice_id: voiceId,
      },
    });
  },

  getSpeechStreamUrl(text: string, voiceId?: string): string {
    const encoded = encodeURIComponent(text);
    const voiceParam = voiceId ? `&voice_id=${encodeURIComponent(voiceId)}` : '';
    return `${API_URL}/video/speech?text=${encoded}${voiceParam}`;
  },
};
