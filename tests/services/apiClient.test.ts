import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiCall, apiGet, isQuotaError } from '@/services/apiClient';

describe('apiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = vi.fn();
  });

  describe('apiCall', () => {
    it('should make a POST request with correct headers', async () => {
      const mockResponse = { data: 'test' };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await apiCall('test-endpoint', { key: 'value' });

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/test-endpoint',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ key: 'value' }),
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it('should retry on failure', async () => {
      (global.fetch as any)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ data: 'success' }),
        });

      const result = await apiCall('test-endpoint', {}, { retries: 1, retryDelay: 10 });

      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ data: 'success' });
    });

    it('should throw on client errors (4xx)', async () => {
      const error = new Error('Invalid input');
      (error as any).status = 400;
      (global.fetch as any).mockRejectedValueOnce(error);

      await expect(apiCall('test-endpoint', {}, { retries: 0 })).rejects.toThrow();
    });
  });

  describe('apiGet', () => {
    it('should make a GET request', async () => {
      const mockResponse = { data: 'test' };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await apiGet('test-endpoint');

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/test-endpoint',
        expect.objectContaining({
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe('isQuotaError', () => {
    it('should detect quota errors', () => {
      expect(isQuotaError({ status: 429 })).toBe(true);
      expect(isQuotaError({ message: 'Rate limit exceeded' })).toBe(true);
      expect(isQuotaError({ message: 'RESOURCE_EXHAUSTED' })).toBe(true);
      expect(isQuotaError({ status: 500 })).toBe(false);
      expect(isQuotaError({ message: 'Some other error' })).toBe(false);
    });
  });
});
