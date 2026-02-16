import { Type } from '@google/genai';
import { GenerationMode, ScriptData, VoiceName, VideoQuality, CostResult } from '../types';
import { pcmToWav, base64ToFloat32Array } from './audioUtils';
import { calculateTextCost, calculateImageCost, calculateVideoCost, calculateAudioCost } from './pricing';
import { apiCall, apiGet, apiCallWithContext } from './apiClient';

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64data = reader.result as string;
      // remove data:video/mp4;base64, prefix if present
      const parts = base64data.split(',');
      resolve(parts.length > 1 ? parts[1] : parts[0]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Generates a random viral idea for inspiration
 */
export const generateRandomIdea = async (): Promise<CostResult<string>> => {
  const prompt = "Generate a single, mind-blowing, one-sentence description of a viral YouTube Short video idea. It should be highly visual, surprising, or oddly satisfying. Focus on 'Wait for it' moments or 'You won't believe' scenarios. Examples: 'A hydraulic press crushing a diamond', 'POV of a sushi chef slicing fugu fish', 'Time-lapse of a skyscraper being built in Minecraft'. Just return the description text, nothing else.";

  const response = await apiCallWithContext<{ text: string; usage: any }>(
    'gemini/generate',
    {
      prompt,
      model: 'gemini-3-flash-preview',
    },
    'idea generation'
  );

  const cost = calculateTextCost(
    'gemini-3-flash-preview',
    response.usage?.promptTokenCount || 0,
    response.usage?.candidatesTokenCount || 0
  );

  return {
    data: response.text?.trim() || "A neon samurai cooking ramen in a futuristic Tokyo alleyway.",
    cost
  };
};

/**
 * Generates a creative continuation idea for extending a video.
 */
export const generateExtensionIdea = async (context: string): Promise<CostResult<string>> => {
  const prompt = `You are a film director. The current scene is described as: "${context}".
  Suggest a creative, surprising, or visually stunning continuation for the next 7 seconds of video.
  Keep it strictly visual and under 20 words. Do not include camera directions like 'Camera pans', just describe the scene action.`;

  const response = await apiCallWithContext<{ text: string; usage: any }>(
    'gemini/generate',
    {
      prompt,
      model: 'gemini-3-flash-preview',
    },
    'extension idea generation'
  );

  const cost = calculateTextCost(
    'gemini-3-flash-preview',
    response.usage?.promptTokenCount || 0,
    response.usage?.candidatesTokenCount || 0
  );

  return {
    data: response.text?.trim() || "The scene suddenly shifts to zero gravity, objects floating upward.",
    cost
  };
};

/**
 * Generates a creative image edit prompt based on context.
 */
export const generateImageEditIdea = async (context: string): Promise<CostResult<string>> => {
  const prompt = `The user has an image described as: "${context}".
  Suggest a short, creative text prompt to edit this image into a different state for the end of a video clip (interpolation target).
  It needs to be a clear instruction for an AI image editor.
  Examples: "Make it nighttime", "Add a futuristic glowing aura", "The object is melting", "Change the style to pixel art", "The character is laughing".
  Return only the prompt text.`;

  const response = await apiCallWithContext<{ text: string; usage: any }>(
    'gemini/generate',
    {
      prompt,
      model: 'gemini-3-flash-preview',
    },
    'edit idea generation'
  );

  const cost = calculateTextCost(
    'gemini-3-flash-preview',
    response.usage?.promptTokenCount || 0,
    response.usage?.candidatesTokenCount || 0
  );

  return {
    data: response.text?.trim() || "Apply a glitch effect to the entire scene.",
    cost
  };
};

/**
 * Generates a viral short script based on a topic.
 */
export const generateScript = async (topic: string): Promise<CostResult<ScriptData>> => {
  const prompt = `
    You are a master viral content strategist for YouTube Shorts.
    Create a concept for: "${topic}".
    Constraint: Max 30 seconds.

    CRITICAL: The script must have a "Hook" in the first 3 seconds to grab attention.

    Return a JSON object with:
    - title: A clickbait/viral title (ALL CAPS, emotional).
    - visualPrompt: A Veo-optimized prompt (<= 120 words) that explicitly covers:
      subject + context, action, style, camera positioning/movement, composition,
      lens/focus effects, and ambience/lighting. Use descriptive cinematic terms.
      Prefer short, clear clauses separated by commas or semicolons.
    - negativePrompt: (optional) A concise list of unwanted elements described as nouns/phrases,
      avoiding instructive words like "no" or "don't". Example: "text overlays, watermarks, logos, extra limbs, distorted faces, flicker".
    - audioNotes: (optional) Audio cues for Veo 3 such as ambience, SFX, and quoted dialogue.
      Use quotes for dialogue. Keep it short and production-friendly.
    - voiceover: The exact script to be spoken. Start with a hook question or statement. Keep it punchy. 60-90 words.
  `;

  const response = await apiCallWithContext<{ text: string; usage: any }>(
    'gemini/generate',
    {
      prompt,
      model: 'gemini-3-flash-preview',
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            visualPrompt: { type: Type.STRING },
            negativePrompt: { type: Type.STRING },
            audioNotes: { type: Type.STRING },
            voiceover: { type: Type.STRING },
          },
          required: ['title', 'visualPrompt', 'voiceover'],
        },
      },
    },
    'script generation'
  );

  const text = response.text;
  if (!text) throw new Error('No script generated');

  const cost = calculateTextCost(
    'gemini-3-flash-preview',
    response.usage?.promptTokenCount || 0,
    response.usage?.candidatesTokenCount || 0
  );

  return {
    data: JSON.parse(text) as ScriptData,
    cost
  };
};

/**
 * Generates an image using Nano Banana (gemini-2.5-flash-image).
 * Used for creating the First Frame.
 */
export const generateImage = async (prompt: string, aspectRatio: string = '9:16'): Promise<CostResult<string>> => {
  const response = await apiCallWithContext<{ image: string; mimeType: string; usage: any }>(
    'gemini/image',
    {
      prompt,
      aspectRatio,
    },
    'image generation',
    { timeout: 60000 }
  );

  // Calculate cost (Flat rate per image)
  const cost = calculateImageCost(1);

  return {
    data: response.image, // Return base64 string directly
    cost
  };
};

/**
 * Edits an image using Nano Banana (gemini-2.5-flash-image).
 * Used for creating the Last Frame based on the First Frame.
 */
export const editImage = async (base64Image: string, prompt: string): Promise<CostResult<string>> => {
  const response = await apiCallWithContext<{ image: string; mimeType: string; usage: any }>(
    'gemini/edit-image',
    {
      base64Image,
      prompt,
    },
    'image editing',
    { timeout: 60000 }
  );

  const cost = calculateImageCost(1);

  return {
    data: response.image,
    cost
  };
};

/**
 * Generates a video using Veo 3.1
 * Supports: Text-to-Video, Image-to-Video (via firstFrame), and Interpolation (via firstFrame + lastFrame)
 */
export const generateVideo = async (
  visualPrompt: string,
  quality: VideoQuality = 'fast',
  aspectRatio: string = '9:16',
  resolution: string = '1080p',
  generationMode: GenerationMode = 'TEXT',
  negativePrompt?: string,
  durationSeconds: 4 | 6 | 8 = resolution === '720p' ? 6 : 8,
  firstFrameBase64?: string,
  lastFrameBase64?: string
): Promise<CostResult<string>> => {
  const response = await apiCallWithContext<{ video: string; mimeType: string }>(
    'gemini/video',
    {
      prompt: visualPrompt,
      quality,
      aspectRatio,
      resolution,
      generationMode,
      negativePrompt,
      durationSeconds,
      firstFrame: firstFrameBase64,
      lastFrame: lastFrameBase64,
    },
    'video generation',
    { timeout: 300000, retries: 2 } // 5 minute timeout for video generation
  );

  // Calculate Cost
  const hasReferenceFrames = Boolean(firstFrameBase64 || lastFrameBase64);
  const effectiveDuration =
    resolution !== '720p' || hasReferenceFrames || generationMode !== 'TEXT' ? 8 : durationSeconds;
  const cost = calculateVideoCost(quality, resolution as any, effectiveDuration);

  // Convert base64 to blob URL
  const byteCharacters = atob(response.video);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: response.mimeType || 'video/mp4' });

  return {
    data: URL.createObjectURL(blob),
    cost
  };
};

/**
 * Extends an existing video using Veo 3.1
 */
export const extendVideo = async (
  previousVideoUrl: string,
  prompt: string,
  negativePrompt?: string
): Promise<CostResult<string>> => {
  // Fetch the existing video blob from the local URL
  const fetchRes = await fetch(previousVideoUrl);
  if (!fetchRes.ok) throw new Error('Could not retrieve existing video for extension.');
  const blob = await fetchRes.blob();
  const base64Data = await blobToBase64(blob);

  const response = await apiCallWithContext<{ video: string; mimeType: string }>(
    'gemini/video',
    {
      prompt,
      quality: 'quality',
      aspectRatio: '9:16',
      resolution: '720p',
      generationMode: 'TEXT',
      negativePrompt,
      durationSeconds: 8,
      video: base64Data,
    },
    'video extension',
    { timeout: 300000, retries: 2 }
  );

  // Calculate Cost
  const cost = calculateVideoCost('quality', '720p', 8);

  // Convert base64 to blob URL
  const byteCharacters = atob(response.video);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const newBlob = new Blob([byteArray], { type: response.mimeType || 'video/mp4' });

  return {
    data: URL.createObjectURL(newBlob),
    cost
  };
};

/**
 * Generates Audio using Gemini TTS with selectable voice
 */
export const generateAudio = async (text: string, voiceName: VoiceName): Promise<CostResult<string>> => {
  const response = await apiCallWithContext<{ audio: string; mimeType: string; usage: any }>(
    'gemini/audio',
    {
      text,
      voiceName,
    },
    'audio generation',
    { timeout: 30000 }
  );

  // Convert Base64 -> Float32 PCM -> WAV Blob -> URL
  const pcmData = base64ToFloat32Array(response.audio);
  const wavBlob = pcmToWav(pcmData, 24000); // 24kHz is standard for this model usually

  const cost = calculateAudioCost(
    response.usage?.promptTokenCount || 0,
    response.usage?.candidatesTokenCount || 0
  );

  return {
    data: URL.createObjectURL(wavBlob),
    cost
  };
};
