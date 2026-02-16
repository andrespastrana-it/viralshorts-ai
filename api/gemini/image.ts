import { GoogleGenAI } from '@google/genai';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import { validatePrompt, validateAspectRatio, createValidationErrorResponse } from '../utils/validation';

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
    const { prompt, aspectRatio = '9:16' } = await req.json();

    // Validate inputs
    const promptValidation = validatePrompt(prompt);
    const aspectRatioValidation = validateAspectRatio(aspectRatio);

    if (!promptValidation.valid || !aspectRatioValidation.valid) {
      return createValidationErrorResponse([
        ...promptValidation.errors,
        ...aspectRatioValidation.errors,
      ]);
    }

    const sanitizedPrompt = promptValidation.sanitized;
    const sanitizedAspectRatio = aspectRatioValidation.sanitized;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: sanitizedPrompt,
      config: {
        responseModalities: ['IMAGE'],
        imageConfig: {
          aspectRatio: sanitizedAspectRatio,
        },
      },
    });

    // Find image part
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return new Response(
          JSON.stringify({
            image: part.inlineData.data,
            mimeType: part.inlineData.mimeType,
            usage: response.usageMetadata,
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }

    return new Response(JSON.stringify({ error: 'No image generated' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Gemini image generation error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to generate image',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
