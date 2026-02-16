/**
 * Input Validation Utilities
 * Validates and sanitizes user inputs for API routes
 */

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  sanitized: any;
}

/**
 * Validates and sanitizes a text prompt
 */
export function validatePrompt(prompt: any, maxLength = 10000): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (!prompt) {
    errors.push({ field: 'prompt', message: 'Prompt is required' });
    return { valid: false, errors, sanitized: null };
  }
  
  if (typeof prompt !== 'string') {
    errors.push({ field: 'prompt', message: 'Prompt must be a string' });
    return { valid: false, errors, sanitized: null };
  }
  
  const trimmed = prompt.trim();
  
  if (trimmed.length === 0) {
    errors.push({ field: 'prompt', message: 'Prompt cannot be empty' });
  }
  
  if (trimmed.length > maxLength) {
    errors.push({ field: 'prompt', message: `Prompt too long (max ${maxLength} characters)` });
  }
  
  // Sanitize: remove control characters but keep newlines
  const sanitized = trimmed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

/**
 * Validates a model name
 */
export function validateModel(model: any): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (!model) {
    errors.push({ field: 'model', message: 'Model is required' });
    return { valid: false, errors, sanitized: null };
  }
  
  if (typeof model !== 'string') {
    errors.push({ field: 'model', message: 'Model must be a string' });
    return { valid: false, errors, sanitized: null };
  }
  
  const validModels = [
    'gemini-3-flash-preview',
    'gemini-2.5-flash-image',
    'gemini-2.5-flash-preview-tts',
    'veo-3.1-generate-preview',
    'veo-3.1-fast-generate-preview',
  ];
  
  if (!validModels.includes(model)) {
    errors.push({ field: 'model', message: `Invalid model. Must be one of: ${validModels.join(', ')}` });
  }
  
  return {
    valid: errors.length === 0,
    errors,
    sanitized: model.trim(),
  };
}

/**
 * Validates aspect ratio
 */
export function validateAspectRatio(aspectRatio: any): ValidationResult {
  const validRatios = ['9:16', '16:9'];
  
  if (!aspectRatio) {
    return { valid: true, errors: [], sanitized: '9:16' }; // Default
  }
  
  if (!validRatios.includes(aspectRatio)) {
    return {
      valid: false,
      errors: [{ field: 'aspectRatio', message: `Must be one of: ${validRatios.join(', ')}` }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: aspectRatio };
}

/**
 * Validates video resolution
 */
export function validateResolution(resolution: any): ValidationResult {
  const validResolutions = ['720p', '1080p', '4k'];
  
  if (!resolution) {
    return { valid: true, errors: [], sanitized: '1080p' }; // Default
  }
  
  if (!validResolutions.includes(resolution)) {
    return {
      valid: false,
      errors: [{ field: 'resolution', message: `Must be one of: ${validResolutions.join(', ')}` }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: resolution };
}

/**
 * Validates video quality
 */
export function validateQuality(quality: any): ValidationResult {
  const validQualities = ['fast', 'quality'];
  
  if (!quality) {
    return { valid: true, errors: [], sanitized: 'fast' }; // Default
  }
  
  if (!validQualities.includes(quality)) {
    return {
      valid: false,
      errors: [{ field: 'quality', message: `Must be one of: ${validQualities.join(', ')}` }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: quality };
}

/**
 * Validates generation mode
 */
export function validateGenerationMode(mode: any): ValidationResult {
  const validModes = ['TEXT', 'IMAGE', 'INTERPOLATION'];
  
  if (!mode) {
    return { valid: true, errors: [], sanitized: 'TEXT' }; // Default
  }
  
  if (!validModes.includes(mode)) {
    return {
      valid: false,
      errors: [{ field: 'generationMode', message: `Must be one of: ${validModes.join(', ')}` }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: mode };
}

/**
 * Validates video duration
 */
export function validateDuration(duration: any): ValidationResult {
  if (!duration) {
    return { valid: true, errors: [], sanitized: 8 }; // Default
  }
  
  const num = Number(duration);
  
  if (isNaN(num)) {
    return {
      valid: false,
      errors: [{ field: 'durationSeconds', message: 'Must be a number' }],
      sanitized: null,
    };
  }
  
  if (![4, 6, 8].includes(num)) {
    return {
      valid: false,
      errors: [{ field: 'durationSeconds', message: 'Must be 4, 6, or 8 seconds' }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: num };
}

/**
* Validates voice name for Gemini TTS
 */
export function validateVoiceName(voiceName: any): ValidationResult {
  const validVoices = ['Fenrir', 'Kore', 'Puck', 'Charon', 'Zephyr'];
  
  if (!voiceName) {
    return {
      valid: false,
      errors: [{ field: 'voiceName', message: 'Voice name is required' }],
      sanitized: null,
    };
  }
  
  if (!validVoices.includes(voiceName)) {
    return {
      valid: false,
      errors: [{ field: 'voiceName', message: `Must be one of: ${validVoices.join(', ')}` }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: voiceName };
}

/**
 * Validates TTS text
 */
export function validateTtsText(text: any): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (!text) {
    errors.push({ field: 'text', message: 'Text is required' });
    return { valid: false, errors, sanitized: null };
  }
  
  if (typeof text !== 'string') {
    errors.push({ field: 'text', message: 'Text must be a string' });
    return { valid: false, errors, sanitized: null };
  }
  
  const trimmed = text.trim();
  
  if (trimmed.length === 0) {
    errors.push({ field: 'text', message: 'Text cannot be empty' });
  }
  
  if (trimmed.length > 5000) {
    errors.push({ field: 'text', message: 'Text too long (max 5000 characters)' });
  }
  
  // Sanitize
  const sanitized = trimmed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

/**
 * Validates ElevenLabs voice ID (basic format check)
 */
export function validateVoiceId(voiceId: any): ValidationResult {
  if (!voiceId) {
    return {
      valid: false,
      errors: [{ field: 'voiceId', message: 'Voice ID is required' }],
      sanitized: null,
    };
  }
  
  if (typeof voiceId !== 'string') {
    return {
      valid: false,
      errors: [{ field: 'voiceId', message: 'Voice ID must be a string' }],
      sanitized: null,
    };
  }
  
  const sanitized = voiceId.trim();
  
  if (sanitized.length < 5) {
    return {
      valid: false,
      errors: [{ field: 'voiceId', message: 'Voice ID too short' }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized };
}

/**
 * Validates base64 image data
 */
export function validateBase64Image(data: any): ValidationResult {
  if (!data) {
    return { valid: true, errors: [], sanitized: null }; // Optional
  }
  
  if (typeof data !== 'string') {
    return {
      valid: false,
      errors: [{ field: 'image', message: 'Image data must be a string' }],
      sanitized: null,
    };
  }
  
  // Check if it looks like base64
  const base64Pattern = /^[A-Za-z0-9+/]*={0,2}$/;
  if (!base64Pattern.test(data)) {
    return {
      valid: false,
      errors: [{ field: 'image', message: 'Invalid base64 image data' }],
      sanitized: null,
    };
  }
  
  // Check size (rough estimate: base64 is ~4/3 of binary size)
  const estimatedSize = (data.length * 3) / 4;
  const maxSize = 10 * 1024 * 1024; // 10MB
  
  if (estimatedSize > maxSize) {
    return {
      valid: false,
      errors: [{ field: 'image', message: 'Image too large (max 10MB)' }],
      sanitized: null,
    };
  }
  
  return { valid: true, errors: [], sanitized: data };
}

/**
 * Creates a validation error response
 */
export function createValidationErrorResponse(errors: ValidationError[]): Response {
  return new Response(
    JSON.stringify({
      error: 'Validation failed',
      details: errors.map(e => `${e.field}: ${e.message}`).join(', '),
      errors,
    }),
    {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}

/**
 * Combines multiple validation results
 */
export function combineValidations(...results: ValidationResult[]): ValidationResult {
  const allErrors = results.flatMap(r => r.errors);
  const allSanitized = results.reduce((acc, r) => {
    if (r.sanitized !== null && r.sanitized !== undefined) {
      // Try to determine the field name from the first error, or use generic
      const fieldName = r.errors[0]?.field || 'value';
      acc[fieldName] = r.sanitized;
    }
    return acc;
  }, {} as any);
  
  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    sanitized: allSanitized,
  };
}
