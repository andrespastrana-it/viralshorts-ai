/**
 * ElevenLabs Service - Uses serverless API routes
 * All API keys are stored server-side
 */

import type { AudioTiming, CostResult, ElevenLabsVoiceSettings } from '../types';
import { apiGet, apiCall } from './apiClient';

export interface ElevenLabsModelOption {
  modelId: string;
  name: string;
  description: string;
  canUseStyle: boolean;
  canUseSpeakerBoost: boolean;
}

export interface ElevenLabsVoiceOption {
  voiceId: string;
  name: string;
  category: string;
  previewUrl: string | null;
  labels: Record<string, string>;
}

export interface ElevenLabsTtsMeta {
  voiceId: string;
  modelId: string;
  durationSeconds: number;
  charCount: number | null;
  requestId: string | null;
  timing: AudioTiming | null;
}

export interface ElevenLabsTtsResult {
  audioUrl: string;
  meta: ElevenLabsTtsMeta;
}

export const listElevenLabsModels = async (): Promise<ElevenLabsModelOption[]> => {
  const response = await apiGet<{ models: ElevenLabsModelOption[] }>('elevenlabs/models');
  return response.models;
};

export const listElevenLabsVoices = async (): Promise<ElevenLabsVoiceOption[]> => {
  const response = await apiGet<{ voices: ElevenLabsVoiceOption[] }>('elevenlabs/voices');
  return response.voices;
};

export const getElevenLabsDefaultVoiceSettings = async (): Promise<ElevenLabsVoiceSettings> => {
  const response = await apiGet<{ settings: ElevenLabsVoiceSettings }>('elevenlabs/settings');
  return response.settings;
};

export const getElevenLabsVoiceSettings = async (voiceId: string): Promise<ElevenLabsVoiceSettings> => {
  // For now, return default settings since ElevenLabs SDK doesn't expose per-voice settings easily
  // This maintains backward compatibility
  return getElevenLabsDefaultVoiceSettings();
};

const base64ToBlob = (base64: string, mimeType: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
};

export const synthesizeElevenLabsWithTimestamps = async (
  text: string,
  voiceId: string,
  settings: ElevenLabsVoiceSettings,
  modelId?: string
): Promise<CostResult<ElevenLabsTtsResult>> => {
  const response = await apiCall<{
    audio: string;
    mimeType: string;
    meta: ElevenLabsTtsMeta;
  }>('elevenlabs/tts', {
    text,
    voiceId,
    modelId,
    settings,
  });

  const audioBlob = base64ToBlob(response.audio, response.mimeType);
  const audioUrl = URL.createObjectURL(audioBlob);

  return {
    data: {
      audioUrl,
      meta: response.meta,
    },
    // ElevenLabs cost varies by tier; we track duration and character count separately.
    cost: 0,
  };
};
