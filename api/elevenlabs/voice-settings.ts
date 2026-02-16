import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { validateEnv, createEnvErrorResponse } from '../utils/env';

export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405 });
  }

  const envValidation = validateEnv();
  if (!envValidation.valid) {
    return createEnvErrorResponse(envValidation);
  }

  try {
    const url = new URL(req.url);
    const voiceId = url.searchParams.get('voiceId');

    if (!voiceId) {
      return new Response(JSON.stringify({ error: 'Missing required parameter: voiceId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
    const settings = await client.voices.settings.get(voiceId);

    const normalizeStability = (value: number): 0 | 0.5 | 1 => {
      if (!Number.isFinite(value)) return 0.5;
      const values: (0 | 0.5 | 1)[] = [0, 0.5, 1];
      return values.reduce((best, candidate) =>
        Math.abs(value - candidate) < Math.abs(value - best) ? candidate : best
      );
    };

    const normalizedSettings = {
      stability: normalizeStability(settings.stability ?? 0.5),
      similarityBoost: settings.similarityBoost ?? 0.8,
      style: settings.style ?? 0,
      speed: settings.speed ?? 1,
      useSpeakerBoost: settings.useSpeakerBoost ?? true,
    };

    return new Response(JSON.stringify({ settings: normalizedSettings }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('ElevenLabs voice settings error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to fetch voice settings',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
