import { GoogleGenAI, Modality } from '@google/genai';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import { validateTtsText, validateVoiceName, createValidationErrorResponse } from '../utils/validation';

export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const envValidation = validateEnv();
  if (!envValidation.valid) {
    return createEnvErrorResponse(envValidation);
  }

  try {
    const { text, voiceName } = await req.json();

    // Validate inputs
    const textValidation = validateTtsText(text);
    const voiceNameValidation = validateVoiceName(voiceName);

    if (!textValidation.valid || !voiceNameValidation.valid) {
      return createValidationErrorResponse([
        ...textValidation.errors,
        ...voiceNameValidation.errors,
      ]);
    }

    const sanitizedText = textValidation.sanitized;
    const sanitizedVoiceName = voiceNameValidation.sanitized;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: [{ parts: [{ text: sanitizedText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: sanitizedVoiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      return new Response(JSON.stringify({ error: 'Audio generation failed' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        audio: base64Audio,
        mimeType: 'audio/wav',
        usage: response.usageMetadata,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Gemini audio generation error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to generate audio',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
