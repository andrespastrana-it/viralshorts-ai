import { VideoQuality } from "../types";

// Pricing in USD per 1M tokens (unless specified otherwise)
export const PRICING = {
  TEXT: {
    'gemini-3-flash-preview': {
      input: 0.50,
      output: 3.00
    }
  },
  IMAGE: {
    'gemini-2.5-flash-image': 0.039 // Per image
  },
  AUDIO: {
    'gemini-2.5-flash-preview-tts': {
      input: 0.50,
      output: 10.00
    }
  },
  VIDEO: {
    // Per second
    'veo-3.1-fast-generate-preview': {
      hd: 0.15, // 720p & 1080p
      uhd: 0.35 // 4k
    },
    'veo-3.1-generate-preview': {
      hd: 0.40,
      uhd: 0.60
    }
  }
};

export const calculateTextCost = (
  model: 'gemini-3-flash-preview', 
  inputTokens: number, 
  outputTokens: number
): number => {
  const rates = PRICING.TEXT[model];
  if (!rates) return 0;
  return (inputTokens / 1_000_000 * rates.input) + (outputTokens / 1_000_000 * rates.output);
};

export const calculateImageCost = (count: number = 1): number => {
  return count * PRICING.IMAGE['gemini-2.5-flash-image'];
};

export const calculateAudioCost = (
  inputTokens: number,
  outputTokens: number
): number => {
  const rates = PRICING.AUDIO['gemini-2.5-flash-preview-tts'];
  return (inputTokens / 1_000_000 * rates.input) + (outputTokens / 1_000_000 * rates.output);
};

export const calculateVideoCost = (
  quality: VideoQuality,
  resolution: '720p' | '1080p' | '4k',
  durationSeconds: number
): number => {
  // Determine model based on quality and resolution (logic mirrored from geminiService)
  let modelName = quality === 'quality' ? 'veo-3.1-generate-preview' : 'veo-3.1-fast-generate-preview';
  
  // Force high-quality model if 4K is requested
  if (resolution === '4k') {
    modelName = 'veo-3.1-generate-preview';
  }

  const rates = PRICING.VIDEO[modelName as keyof typeof PRICING.VIDEO];
  if (!rates) return 0;

  const perSecondRate = resolution === '4k' ? rates.uhd : rates.hd;
  return perSecondRate * durationSeconds;
};
