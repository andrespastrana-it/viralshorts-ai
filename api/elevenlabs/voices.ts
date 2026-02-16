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
    const response = await client.voices.getAll({ showLegacy: false });

    const voices = (response.voices || []).map((voice) => ({
      voiceId: voice.voiceId,
      name: voice.name || voice.voiceId,
      category: voice.category || 'general',
      previewUrl: voice.previewUrl || null,
      labels: voice.labels || {},
    }));

    return new Response(JSON.stringify({ voices }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('ElevenLabs voices error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to fetch voices',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
