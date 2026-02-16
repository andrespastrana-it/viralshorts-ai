import { GoogleGenAI } from '@google/genai';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import { validateBase64Image, validatePrompt, createValidationErrorResponse } from '../utils/validation';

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
    const { base64Image, prompt } = await req.json();

    // Validate inputs (base64Image is required for edit-image)
    if (!base64Image) {
      return createValidationErrorResponse([
        { field: 'base64Image', message: 'Base64 image is required' },
      ]);
    }

    const base64ImageValidation = validateBase64Image(base64Image);
    const promptValidation = validatePrompt(prompt);

    if (!base64ImageValidation.valid || !promptValidation.valid) {
      return createValidationErrorResponse([
        ...base64ImageValidation.errors,
        ...promptValidation.errors,
      ]);
    }

    const sanitizedBase64Image = base64ImageValidation.sanitized;
    const sanitizedPrompt = promptValidation.sanitized;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png',
              data: sanitizedBase64Image,
            },
          },
          { text: sanitizedPrompt },
        ],
      },
      config: {
        responseModalities: ['IMAGE'],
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
    console.error('Gemini image edit error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to edit image',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
