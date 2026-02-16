/**
 * Centralized API client with retry logic and error handling
 * All AI API calls go through serverless functions
 */

export interface ApiClientOptions {
  retries?: number;
  timeout?: number;
  retryDelay?: number;
}

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
}

const API_BASE = '/api';

/**
 * Performs an API call with exponential backoff retry logic
 */
export async function apiCall<T>(
  endpoint: string,
  data: unknown,
  options: ApiClientOptions = {}
): Promise<T> {
  const { retries = 3, timeout = 60000, retryDelay = 1000 } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `API Error: ${response.status} ${response.statusText}`
        );
      }

      return await response.json();
    } catch (error: any) {
      lastError = error;

      // Don't retry on client errors (4xx)
      if (error.status >= 400 && error.status < 500) {
        throw error;
      }

      // Don't retry if it's the last attempt
      if (attempt === retries) {
        break;
      }

      // Exponential backoff with jitter
      const delay = retryDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('Max retries exceeded');
}

/**
 * Performs a GET API call
 */
export async function apiGet<T>(
  endpoint: string,
  options: ApiClientOptions = {}
): Promise<T> {
  const { retries = 3, timeout = 30000, retryDelay = 1000 } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `API Error: ${response.status} ${response.statusText}`
        );
      }

      return await response.json();
    } catch (error: any) {
      lastError = error;

      // Don't retry on client errors (4xx)
      if (error.status >= 400 && error.status < 500) {
        throw error;
      }

      // Don't retry if it's the last attempt
      if (attempt === retries) {
        break;
      }

      // Exponential backoff with jitter
      const delay = retryDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('Max retries exceeded');
}

/**
 * Checks if an error is a quota/rate limit error
 */
export function isQuotaError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.status === 429 ||
    msg.includes('"code":429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota')
  );
}

/**
 * Wraps an API call with context for better error messages
 */
export async function apiCallWithContext<T>(
  endpoint: string,
  data: unknown,
  context: string,
  options?: ApiClientOptions
): Promise<T> {
  try {
    return await apiCall<T>(endpoint, data, options);
  } catch (error: any) {
    if (isQuotaError(error)) {
      throw new Error(
        `Rate limit hit during ${context}. Please wait a moment and try again.`
      );
    }
    throw new Error(`${context} failed: ${error.message}`);
  }
}
