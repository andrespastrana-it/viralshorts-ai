import { GoogleGenAI } from '@google/genai';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import {
  validatePrompt,
  validateQuality,
  validateAspectRatio,
  validateResolution,
  validateGenerationMode,
  validateDuration,
  validateBase64Image,
  createValidationErrorResponse,
} from '../utils/validation';

// Video generation needs longer timeout - use Node.js runtime instead of Edge
export const config = {
  runtime: 'nodejs',
  maxDuration: 300, // 5 minutes
};

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const envValidation = validateEnv();
  if (!envValidation.valid) {
    return createEnvErrorResponse(envValidation);
  }

  try {
    const {
      prompt,
      quality = 'fast',
      aspectRatio = '9:16',
      resolution = '1080p',
      generationMode = 'TEXT',
      negativePrompt,
      durationSeconds = 8,
      firstFrame,
      lastFrame,
    } = await req.json();

    // Validate inputs
    const promptValidation = validatePrompt(prompt);
    const qualityValidation = validateQuality(quality);
    const aspectRatioValidation = validateAspectRatio(aspectRatio);
    const resolutionValidation = validateResolution(resolution);
    const generationModeValidation = validateGenerationMode(generationMode);
    const durationValidation = validateDuration(durationSeconds);
    const firstFrameValidation = validateBase64Image(firstFrame);
    const lastFrameValidation = validateBase64Image(lastFrame);

    if (
      !promptValidation.valid ||
      !qualityValidation.valid ||
      !aspectRatioValidation.valid ||
      !resolutionValidation.valid ||
      !generationModeValidation.valid ||
      !durationValidation.valid ||
      !firstFrameValidation.valid ||
      !lastFrameValidation.valid
    ) {
      return createValidationErrorResponse([
        ...promptValidation.errors,
        ...qualityValidation.errors,
        ...aspectRatioValidation.errors,
        ...resolutionValidation.errors,
        ...generationModeValidation.errors,
        ...durationValidation.errors,
        ...firstFrameValidation.errors,
        ...lastFrameValidation.errors,
      ]);
    }

    const sanitizedPrompt = promptValidation.sanitized;
    const sanitizedQuality = qualityValidation.sanitized;
    const sanitizedAspectRatio = aspectRatioValidation.sanitized;
    const sanitizedResolution = resolutionValidation.sanitized;
    const sanitizedGenerationMode = generationModeValidation.sanitized;
    const sanitizedDuration = durationValidation.sanitized;
    const sanitizedFirstFrame = firstFrameValidation.sanitized;
    const sanitizedLastFrame = lastFrameValidation.sanitized;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // Determine model based on quality
    let modelName = sanitizedQuality === 'quality' ? 'veo-3.1-generate-preview' : 'veo-3.1-fast-generate-preview';
    if (sanitizedResolution === '4k') {
      modelName = 'veo-3.1-generate-preview';
    }

    const hasReferenceFrames = Boolean(sanitizedFirstFrame || sanitizedLastFrame);
    const effectiveDuration =
      sanitizedResolution !== '720p' || hasReferenceFrames || sanitizedGenerationMode !== 'TEXT' ? 8 : sanitizedDuration;

    const personGeneration = sanitizedGenerationMode === 'TEXT' ? 'allow_all' : 'allow_adult';
    const trimmedNegativePrompt = negativePrompt?.trim();

    const requestOptions: any = {
      model: modelName,
      prompt: sanitizedPrompt,
      config: {
        numberOfVideos: 1,
        resolution: sanitizedResolution,
        aspectRatio: sanitizedAspectRatio,
        durationSeconds: effectiveDuration,
        personGeneration,
        ...(trimmedNegativePrompt ? { negativePrompt: trimmedNegativePrompt } : {}),
      },
    };

    // Add First Frame (Image-to-Video)
    if (sanitizedFirstFrame) {
      requestOptions.image = {
        imageBytes: sanitizedFirstFrame,
        mimeType: 'image/png',
      };
    }

    // Add Last Frame (Interpolation)
    if (sanitizedLastFrame) {
      if (!sanitizedFirstFrame) {
        return new Response(
          JSON.stringify({ error: 'Cannot define a last frame without a first frame' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      requestOptions.lastFrame = {
        imageBytes: sanitizedLastFrame,
        mimeType: 'image/png',
      };
    }

    let operation = await ai.models.generateVideos(requestOptions);

    // Polling loop
    while (!operation.done) {
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Poll every 5 seconds
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;

    if (!videoUri) {
      return new Response(JSON.stringify({ error: 'Video generation failed or returned no URI' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Fetch the video using the API key
    const videoResponse = await fetch(`${videoUri}&key=${process.env.GEMINI_API_KEY}`);

    if (!videoResponse.ok) {
      const errorText = await videoResponse.text();
      let errorMessage = `Download failed: ${videoResponse.status} ${videoResponse.statusText}`;
      try {
        const jsonErr = JSON.parse(errorText);
        errorMessage = `Download failed: ${jsonErr.error?.message || videoResponse.statusText}`;
      } catch {
        // Use default error message
      }
      return new Response(JSON.stringify({ error: errorMessage }), {
        status: videoResponse.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const videoBlob = await videoResponse.blob();
    const videoBase64 = await blobToBase64(videoBlob);

    return new Response(
      JSON.stringify({
        video: videoBase64,
        mimeType: videoBlob.type || 'video/mp4',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Gemini video generation error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to generate video',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64data = reader.result as string;
      const parts = base64data.split(',');
      resolve(parts.length > 1 ? parts[1] : parts[0]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
