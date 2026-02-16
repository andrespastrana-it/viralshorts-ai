import { GoogleGenAI, Type } from '@google/genai';
import { validateEnv, createEnvErrorResponse } from '../utils/env';
import { validatePrompt, validateModel, createValidationErrorResponse } from '../utils/validation';

export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  // Validate environment variables
  const envValidation = validateEnv();
  if (!envValidation.valid) {
    return createEnvErrorResponse(envValidation);
  }

  try {
    const { prompt, model, config: generationConfig } = await req.json();

    // Validate inputs
    const promptValidation = validatePrompt(prompt);
    const modelValidation = validateModel(model);

    if (!promptValidation.valid || !modelValidation.valid) {
      return createValidationErrorResponse([
        ...promptValidation.errors,
        ...modelValidation.errors,
      ]);
    }

    const sanitizedPrompt = promptValidation.sanitized;
    const sanitizedModel = modelValidation.sanitized;

    const apiKey = process.env.GEMINI_API_KEY;
    const ai = new GoogleGenAI({ apiKey });

    const requestOptions: any = {
      model: sanitizedModel,
      contents: sanitizedPrompt,
    };

    if (generationConfig) {
      requestOptions.config = generationConfig;
    }

    const response = await ai.models.generateContent(requestOptions);

    return new Response(
      JSON.stringify({
        text: response.text,
        usage: response.usageMetadata,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Gemini generate error:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Failed to generate content',
        status: error.status,
      }),
      {
        status: error.status || 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
