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
    const models = await client.models.list();

    const filteredModels = models
      .filter((m) => m.canDoTextToSpeech)
      .map((model) => ({
        modelId: model.modelId,
        name: model.name || model.modelId,
        description: model.description || '',
        canUseStyle: Boolean(model.canUseStyle),
        canUseSpeakerBoost: Boolean(model.canUseSpeakerBoost),
      }));

    return new Response(JSON.stringify({ models: filteredModels }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('ElevenLabs models error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to fetch models',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
