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
    const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
    const defaults = await client.voices.settings.getDefault();

    const normalizeStability = (value: number): 0 | 0.5 | 1 => {
      if (!Number.isFinite(value)) return 0.5;
      const values: (0 | 0.5 | 1)[] = [0, 0.5, 1];
      return values.reduce((best, candidate) =>
        Math.abs(value - candidate) < Math.abs(value - best) ? candidate : best
      );
    };

    const settings = {
      stability: normalizeStability(defaults.stability ?? 0.5),
      similarityBoost: defaults.similarityBoost ?? 0.8,
      style: defaults.style ?? 0,
      speed: defaults.speed ?? 1,
      useSpeakerBoost: defaults.useSpeakerBoost ?? true,
    };

    return new Response(JSON.stringify({ settings }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('ElevenLabs default settings error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to fetch default settings',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
