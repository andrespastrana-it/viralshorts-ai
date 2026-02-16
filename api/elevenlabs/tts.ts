import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import { validateTtsText, validateVoiceId, createValidationErrorResponse } from '../utils/validation';

export const config = { runtime: 'edge' };

const DEFAULT_MODEL_ID = 'eleven_multilingual_v2';
const DEFAULT_OUTPUT_FORMAT = 'mp3_44100_128';

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const envValidation = validateEnv();
  if (!envValidation.valid) {
    return createEnvErrorResponse(envValidation);
  }

  try {
    const { text, voiceId, modelId, settings } = await req.json();

    // Validate inputs
    const textValidation = validateTtsText(text);
    const voiceIdValidation = validateVoiceId(voiceId);

    if (!textValidation.valid || !voiceIdValidation.valid) {
      return createValidationErrorResponse([
        ...textValidation.errors,
        ...voiceIdValidation.errors,
      ]);
    }

    const sanitizedText = textValidation.sanitized;
    const sanitizedVoiceId = voiceIdValidation.sanitized;

    const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
    const resolvedModelId = modelId || DEFAULT_MODEL_ID;

    // Normalize stability to accepted values
    const normalizeStability = (value: number): 0 | 0.5 | 1 => {
      if (!Number.isFinite(value)) return 0.5;
      const values: (0 | 0.5 | 1)[] = [0, 0.5, 1];
      return values.reduce((best, candidate) =>
        Math.abs(value - candidate) < Math.abs(value - best) ? candidate : best
      );
    };

    const voiceSettings = settings
      ? {
          stability: normalizeStability(settings.stability),
          similarityBoost: settings.similarityBoost ?? 0.8,
          style: settings.style ?? 0,
          speed: settings.speed ?? 1,
          useSpeakerBoost: settings.useSpeakerBoost ?? true,
        }
      : undefined;

    const { data, rawResponse } = await client.textToSpeech
      .convertWithTimestamps(sanitizedVoiceId, {
        text: sanitizedText,
        modelId: resolvedModelId,
        outputFormat: DEFAULT_OUTPUT_FORMAT,
        ...(voiceSettings ? { voiceSettings } : {}),
      })
      .withRawResponse();

    // Convert base64 audio to response
    const audioBuffer = Buffer.from(data.audioBase64, 'base64');

    const alignment = data.normalizedAlignment || data.alignment;
    const ends = alignment?.characterEndTimesSeconds;
    const durationSeconds = ends && ends.length > 0 ? Math.max(...ends) : 0;

    const charCountRaw = rawResponse.headers.get('x-character-count');
    const requestId = rawResponse.headers.get('request-id');
    const charCount = charCountRaw ? Number(charCountRaw) || null : null;

    const timing = alignment
      ? {
          characters: alignment.characters,
          characterStartTimesSeconds: alignment.characterStartTimesSeconds,
          characterEndTimesSeconds: alignment.characterEndTimesSeconds,
          durationSeconds,
        }
      : null;

    return new Response(
      JSON.stringify({
        audio: data.audioBase64,
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: sanitizedVoiceId,
          modelId: resolvedModelId,
          durationSeconds,
          charCount,
          requestId,
          timing,
        },
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('ElevenLabs TTS error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to synthesize speech',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
