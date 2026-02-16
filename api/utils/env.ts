/**
 * Environment Variable Validation
 * Ensures required API keys are set before serverless functions run
 */

export interface EnvValidationResult {
  valid: boolean;
  missing: string[];
  configured: string[];
}

export interface EnvConfig {
  geminiApiKey: string | undefined;
  elevenLabsApiKey: string | undefined;
  isDevelopment: boolean;
  isProduction: boolean;
}

/**
 * Validates that required environment variables are set
 */
export function validateEnv(): EnvValidationResult {
  const missing: string[] = [];
  const configured: string[] = [];

  // Check Gemini API Key
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'PLACEHOLDER_API_KEY') {
    missing.push('GEMINI_API_KEY');
  } else {
    configured.push('GEMINI_API_KEY');
  }

  // Check ElevenLabs API Key (optional but recommended)
  if (!process.env.ELEVENLABS_API_KEY) {
    // ElevenLabs is optional if using Gemini TTS
    configured.push('ELEVENLABS_API_KEY (optional)');
  } else {
    configured.push('ELEVENLABS_API_KEY');
  }

  return {
    valid: missing.length === 0,
    missing,
    configured,
  };
}

/**
 * Gets environment configuration
 */
export function getEnvConfig(): EnvConfig {
  return {
    geminiApiKey: process.env.GEMINI_API_KEY,
    elevenLabsApiKey: process.env.ELEVENLABS_API_KEY,
    isDevelopment: process.env.NODE_ENV !== 'production',
    isProduction: process.env.NODE_ENV === 'production',
  };
}

/**
 * Validates environment and returns error response if invalid
 * Use at the start of API routes
 */
export function validateEnvOrThrow(): void {
  const validation = validateEnv();
  
  if (!validation.valid) {
    const missing = validation.missing.join(', ');
    throw new Error(
      `Missing required environment variables: ${missing}. ` +
      `Please set them in your .env.local file or Vercel dashboard.`
    );
  }
}

/**
 * Creates a standardized error response for missing env vars
 */
export function createEnvErrorResponse(validation: EnvValidationResult): Response {
  const missingVars = validation.missing.map(v => `• ${v}`).join('\n');
  
  return new Response(
    JSON.stringify({
      error: 'Server configuration error',
      message: 'Required environment variables are not set',
      details: `Missing: ${validation.missing.join(', ')}`,
      help: {
        local: 'Add variables to .env.local file',
        production: 'Add variables in Vercel dashboard under Settings > Environment Variables',
        documentation: 'See API_TESTING.md for setup instructions',
      },
    }),
    {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}
